"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { SystemEvent } from "@/lib/mockData";
import {
  buildEventsQueryString,
  getFilterKey,
  normalizeSearch,
  normalizeSeverity,
  type EventsFilterParams,
  type SeverityFilter,
} from "@/lib/events";
import { logEvent } from "@/lib/logger";
import { ErrorBoundary } from "./ErrorBoundary";
import { EventFeed } from "./EventFeed";
import { FilterBar } from "./FilterBar";
import { IncidentDrawer } from "./IncidentDrawer";
import styles from "./Workspace.module.css";

interface EventWorkspaceProps {
  readonly initialEvents: SystemEvent[];
  readonly initialTotal: number;
  readonly initialSearch: string;
  readonly initialSeverity: SeverityFilter;
}

/**
 * Interactive client coordinator connecting URL query state (`useSearchParams`),
 * debounced filter updates, cancellable `/api/events` fetches, and isolated event inspection.
 *
 * @param props.initialEvents - Events pre-filtered on the server during SSR.
 * @param props.initialTotal - Initial total matching count from SSR.
 * @param props.initialSearch - Initial search query parsed by the Server Component.
 * @param props.initialSeverity - Initial severity filter parsed by the Server Component.
 * @returns Two-pane interactive operations workspace.
 */
export function EventWorkspace({
  initialEvents,
  initialTotal,
  initialSearch,
  initialSeverity,
}: EventWorkspaceProps) {
  const searchParams = useSearchParams();
  const urlSearch = normalizeSearch(searchParams.get("search"));
  const urlSeverity = normalizeSeverity(searchParams.get("severity"));

  const [events, setEvents] = useState<SystemEvent[]>(initialEvents);
  const [totalEvents, setTotalEvents] = useState<number>(initialTotal);
  const [loadingEvents, setLoadingEvents] = useState<boolean>(false);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [manualRetryNonce, setManualRetryNonce] = useState<number>(0);

  const [selectedEvent, setSelectedEvent] = useState<SystemEvent | null>(null);
  const [selectionNonce, setSelectionNonce] = useState<number>(0);
  const [abortEpoch, setAbortEpoch] = useState<number>(0);

  // Tracks the exact filter pair already reflected in `events` (seeded by SSR) so initial mount never refetches.
  const loadedFilterKeyRef = useRef<string>(
    getFilterKey({ search: initialSearch, severity: initialSeverity })
  );
  const activeFetchControllerRef = useRef<AbortController | null>(null);
  const fetchSeqRef = useRef<number>(0);
  const lastManualRetryNonceRef = useRef<number>(0);

  /**
   * Updates URL query parameters without triggering a redundant Server Component roundtrip.
   * Next.js 15 patches pushState so useSearchParams stays in sync with Back/Forward history.
   */
  const handleCommitFilters = useCallback((next: EventsFilterParams): void => {
    const nextQuery = buildEventsQueryString(next);
    const currentParams = new URLSearchParams(window.location.search);
    const currentQuery = buildEventsQueryString({
      search: normalizeSearch(currentParams.get("search")),
      severity: normalizeSeverity(currentParams.get("severity")),
    });

    if (nextQuery === currentQuery) {
      return;
    }

    const targetUrl =
      nextQuery.length > 0 ? `${window.location.pathname}${nextQuery}` : window.location.pathname;
    window.history.pushState(null, "", targetUrl);
  }, []);

  useEffect(() => {
    const targetKey = getFilterKey({ search: urlSearch, severity: urlSeverity });
    const isRetry = manualRetryNonce !== lastManualRetryNonceRef.current;
    lastManualRetryNonceRef.current = manualRetryNonce;

    if (!isRetry && targetKey === loadedFilterKeyRef.current) {
      // Clear loading state if the user navigated back to the already-loaded filter mid-request.
      if (activeFetchControllerRef.current) {
        activeFetchControllerRef.current.abort("reverted");
        activeFetchControllerRef.current = null;
        fetchSeqRef.current += 1;
      }
      setLoadingEvents(false);
      setEventsError(null);
      return;
    }

    // Filter changed while possibly streaming an incident summary: abort any in-flight stream.
    if (!isRetry) {
      setAbortEpoch((n) => n + 1);
    }

    if (activeFetchControllerRef.current) {
      activeFetchControllerRef.current.abort("superseded");
    }

    const controller = new AbortController();
    activeFetchControllerRef.current = controller;
    const seq = ++fetchSeqRef.current;

    setLoadingEvents(true);
    setEventsError(null);

    async function fetchFilteredEvents(): Promise<void> {
      try {
        const query = buildEventsQueryString({ search: urlSearch, severity: urlSeverity });
        const response = await fetch(`/api/events${query}`, {
          signal: controller.signal,
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error(`Events request failed with HTTP ${response.status}`);
        }

        const data = (await response.json()) as { events?: SystemEvent[]; total?: number };
        if (controller.signal.aborted || fetchSeqRef.current !== seq) {
          return;
        }

        const nextEvents = Array.isArray(data.events) ? data.events : [];
        loadedFilterKeyRef.current = targetKey;
        setEvents(nextEvents);
        setTotalEvents(typeof data.total === "number" ? data.total : nextEvents.length);
        setLoadingEvents(false);
      } catch (err: unknown) {
        const isAbort =
          controller.signal.aborted ||
          (err instanceof DOMException && err.name === "AbortError") ||
          (err instanceof Error && err.name === "AbortError");

        if (isAbort || fetchSeqRef.current !== seq) {
          return;
        }

        const message = err instanceof Error ? err.message : "Failed to load filtered system events.";
        logEvent("error", "Filtered event fetch failed", {
          scope: "EventWorkspace",
          details: { search: urlSearch, severity: urlSeverity, message },
        });
        setEventsError(message);
        setLoadingEvents(false);
      } finally {
        if (activeFetchControllerRef.current === controller) {
          activeFetchControllerRef.current = null;
        }
      }
    }

    void fetchFilteredEvents();

    return () => {
      controller.abort("effect-cleanup");
      if (activeFetchControllerRef.current === controller) {
        activeFetchControllerRef.current = null;
      }
    };
  }, [urlSearch, urlSeverity, manualRetryNonce]);

  const handleSelectEvent = useCallback((evt: SystemEvent): void => {
    setSelectedEvent(evt);
    setSelectionNonce((n) => n + 1);
  }, []);

  const handleRetryFetch = useCallback((): void => {
    setManualRetryNonce((n) => n + 1);
  }, []);

  return (
    <main id="workspace-main" className={styles.workspaceGrid}>
      <section className={styles.leftPane} aria-label="Event feed and filters">
        <ErrorBoundary scopeName="Event Filters">
          <FilterBar
            committedSearch={urlSearch}
            committedSeverity={urlSeverity}
            totalCount={totalEvents}
            isLoading={loadingEvents}
            onCommitFilters={handleCommitFilters}
          />
        </ErrorBoundary>

        <ErrorBoundary scopeName="Event Feed">
          <EventFeed
            events={events}
            selectedEventId={selectedEvent?.id ?? null}
            errorMessage={eventsError}
            onSelectEvent={handleSelectEvent}
            onRetryFetch={handleRetryFetch}
          />
        </ErrorBoundary>
      </section>

      <IncidentDrawer
        selectedEvent={selectedEvent}
        selectionNonce={selectionNonce}
        abortEpoch={abortEpoch}
      />
    </main>
  );
}
