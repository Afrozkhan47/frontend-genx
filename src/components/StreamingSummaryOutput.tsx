"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import type { SystemEvent } from "@/lib/mockData";
import { logEvent } from "@/lib/logger";
import { useRenderBadge } from "@/lib/useRenderBadge";
import styles from "./Workspace.module.css";

type StreamStatus = "idle" | "streaming" | "complete" | "aborted" | "error";

interface StreamingSummaryOutputProps {
  readonly selectedEvent: SystemEvent | null;
  readonly selectionNonce: number;
  readonly abortEpoch: number;
}

const INLINE_TOKEN_REGEX = /(`[^`]+`|\*\*[^*]+\*\*)/g;

/**
 * Safely renders inline bold and code markdown segments into React nodes without HTML injection.
 * Unclosed delimiters mid-stream gracefully remain plain text until their closing token arrives.
 *
 * @param line - Single markdown text line.
 * @param keyPrefix - Deterministic React key prefix for the line.
 * @returns Array of text and formatted inline React nodes.
 */
function renderInlineSegments(line: string, keyPrefix: string): React.ReactNode[] {
  return line.split(INLINE_TOKEN_REGEX).map((segment, idx) => {
    if (segment.startsWith("**") && segment.endsWith("**") && segment.length > 4) {
      return <strong key={`${keyPrefix}-b-${idx}`}>{segment.slice(2, -2)}</strong>;
    }
    if (segment.startsWith("`") && segment.endsWith("`") && segment.length > 2) {
      return (
        <code key={`${keyPrefix}-c-${idx}`} className={styles.inlineCode}>
          {segment.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={`${keyPrefix}-t-${idx}`}>{segment}</React.Fragment>;
  });
}

/**
 * Converts streamed markdown lines into accessible semantic elements.
 *
 * @param text - Accumulated summary markdown string.
 * @returns Rendered heading and paragraph nodes.
 */
function renderFormattedSummary(text: string): React.ReactNode {
  const blocks = text.split(/\n+/);
  return blocks
    .filter((block) => block.trim().length > 0)
    .map((block, idx) => {
      if (block.startsWith("### ")) {
        return (
          <h4 key={`h-${idx}`} className={styles.summaryHeading}>
            {renderInlineSegments(block.slice(4), `h-${idx}`)}
          </h4>
        );
      }
      return (
        <p key={`p-${idx}`} className={styles.summaryParagraph}>
          {renderInlineSegments(block, `p-${idx}`)}
        </p>
      );
    });
}

/**
 * Leaf component owning live token streaming state (`summaryText`, `status`, `errorMessage`).
 * Isolating token state here guarantees that streaming chunks never re-render the parent
 * workspace, filter bar, 500-row event list, or HeavyPayloadFormatter.
 *
 * @param props.selectedEvent - Currently selected system event, or null before selection.
 * @param props.selectionNonce - Monotonic trigger incremented on each explicit selection.
 * @param props.abortEpoch - Increments when committed filters change to cancel active streams.
 * @returns Isolated streaming incident summary card with cancellation and retry controls.
 */
export function StreamingSummaryOutput({
  selectedEvent,
  selectionNonce,
  abortEpoch,
}: StreamingSummaryOutputProps) {
  const [summaryText, setSummaryText] = useState("");
  const [status, setStatus] = useState<StreamStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const [retryCounter, setRetryCounter] = useState(0);

  const activeControllerRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);
  const statusRef = useRef<StreamStatus>("idle");
  statusRef.current = status;
  const prevAbortEpochRef = useRef(abortEpoch);
  const badgeRef = useRenderBadge("Summary renders");

  const cancelActiveStream = useCallback((nextStatus?: StreamStatus, announcement?: string) => {
    requestIdRef.current += 1;
    if (activeControllerRef.current) {
      activeControllerRef.current.abort("cancelled");
      activeControllerRef.current = null;
    }
    if (nextStatus) {
      setStatus(nextStatus);
    }
    if (announcement) {
      setLiveAnnouncement(announcement);
    }
  }, []);

  // Abort any in-flight stream cleanly when committed filters change
  useEffect(() => {
    if (abortEpoch !== prevAbortEpochRef.current) {
      prevAbortEpochRef.current = abortEpoch;
      if (statusRef.current === "streaming") {
        cancelActiveStream("aborted", "Stream stopped because event filters changed.");
      }
    }
  }, [abortEpoch, cancelActiveStream]);

  // Start a new stream whenever the user selects an event or clicks Retry
  useEffect(() => {
    if (!selectedEvent || selectionNonce === 0) {
      return;
    }

    const controller = new AbortController();
    activeControllerRef.current = controller;
    const requestId = ++requestIdRef.current;
    const eventId = selectedEvent.id;

    setSummaryText("");
    setErrorMessage(null);
    setStatus("streaming");
    setLiveAnnouncement("");

    async function runStream(): Promise<void> {
      let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
      try {
        const response = await fetch(
          `/api/stream-summary?eventId=${encodeURIComponent(eventId)}`,
          {
            signal: controller.signal,
            cache: "no-store",
          }
        );

        if (!response.ok) {
          throw new Error(`Stream endpoint returned HTTP ${response.status}`);
        }
        if (!response.body) {
          throw new Error("Stream response did not contain a readable body");
        }

        reader = response.body.getReader();
        const decoder = new TextDecoder();

        while (true) {
          const { done, value } = await reader.read();

          // Guard against stale microtasks after AbortController cancellation or rapid A -> B -> A switches
          if (controller.signal.aborted || requestIdRef.current !== requestId) {
            break;
          }

          if (done) {
            const remainder = decoder.decode();
            if (remainder.length > 0) {
              setSummaryText((prev) => prev + remainder);
            }
            break;
          }

          const chunk = decoder.decode(value, { stream: true });
          if (chunk.length > 0) {
            setSummaryText((prev) => prev + chunk);
          }
        }

        if (!controller.signal.aborted && requestIdRef.current === requestId) {
          setStatus("complete");
          setLiveAnnouncement(`Incident analysis complete for ${eventId}.`);
        }
      } catch (err: unknown) {
        const isAbort =
          controller.signal.aborted ||
          (err instanceof DOMException && err.name === "AbortError") ||
          (err instanceof Error && err.name === "AbortError");

        if (isAbort || requestIdRef.current !== requestId) {
          return;
        }

        const message = err instanceof Error ? err.message : "Unable to stream AI incident summary.";
        logEvent("error", "Streaming incident summary failed", {
          scope: "StreamingSummaryOutput",
          details: { eventId, message },
        });
        setErrorMessage(message);
        setStatus("error");
        setLiveAnnouncement(`Analysis failed for ${eventId}.`);
      } finally {
        if (reader) {
          if (controller.signal.aborted) {
            await reader.cancel().catch(() => undefined);
          }
          try {
            reader.releaseLock();
          } catch {
            // Lock may already be released once stream cancellation resolves
          }
        }
        if (activeControllerRef.current === controller) {
          activeControllerRef.current = null;
        }
      }
    }

    void runStream();

    return () => {
      controller.abort("superseded");
      if (activeControllerRef.current === controller) {
        activeControllerRef.current = null;
      }
    };
  }, [selectedEvent, selectionNonce, retryCounter]);

  const statusLabel =
    status === "streaming"
      ? "Streaming"
      : status === "complete"
        ? "Complete"
        : status === "aborted"
          ? "Stopped"
          : status === "error"
            ? "Error"
            : "Ready";

  return (
    <section className={styles.creamCard} aria-label="AI Incident Summary">
      <div className={styles.streamToolbar}>
        <div className={styles.streamStateGroup}>
          <span
            className={`${styles.streamPillCream} ${
              status === "streaming"
                ? styles.streamPillActiveCream
                : status === "error"
                  ? styles.streamPillErrorCream
                  : ""
            }`}
          >
            {status === "streaming" && <span className={styles.pulseDotLight} aria-hidden="true" />}
            <span>{statusLabel}</span>
          </span>

          <span ref={badgeRef} className={styles.renderBadgeCream} data-testid="stream-render-count">
            Summary renders: 1
          </span>
        </div>

        <div className={styles.counterRow}>
          {status === "streaming" && (
            <button
              type="button"
              onClick={() => cancelActiveStream("aborted", "Analysis stopped by user.")}
              className={styles.creamActionButton}
            >
              Stop stream
            </button>
          )}
          {selectedEvent && status !== "streaming" && (
            <button
              type="button"
              onClick={() => setRetryCounter((n) => n + 1)}
              className={styles.creamActionButton}
            >
              Re-run analysis
            </button>
          )}
        </div>
      </div>

      {/* Single polite live region announcing milestone transitions rather than every partial token */}
      <div className="visuallyHidden" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {errorMessage ? (
        <div role="alert" className={styles.creamAlertBanner}>
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setRetryCounter((n) => n + 1)}
            className={styles.creamActionButton}
          >
            Retry stream
          </button>
        </div>
      ) : (
        <div className={styles.summaryBody} data-testid="summary-output">
          {summaryText.length > 0 ? (
            renderFormattedSummary(summaryText)
          ) : (
            <p className={styles.summaryPlaceholder}>
              {status === "streaming"
                ? `Connecting to analysis stream for ${selectedEvent?.id}...`
                : status === "aborted"
                  ? "Stream stopped before tokens arrived. Click Re-run analysis or select another event."
                  : "Select an event from the feed to generate a live AI incident analysis."}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
