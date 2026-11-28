import React, { Suspense } from "react";
import { EventWorkspace } from "@/components/EventWorkspace";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import styles from "@/components/Workspace.module.css";
import { filterEvents, normalizeSearch, normalizeSeverity } from "@/lib/events";

interface HomePageProps {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/**
 * React Server Component entry point.
 * Loads and filters the initial event set directly on the server from URL searchParams
 * so the browser renders populated data immediately with zero redundant mount fetches.
 *
 * @param props.searchParams - Next.js 15 async route query parameter map.
 * @returns Server-rendered header shell and hydrated interactive EventWorkspace.
 */
export default async function HomePage({ searchParams }: HomePageProps) {
  const resolvedParams = await searchParams;
  const initialSearch = normalizeSearch(resolvedParams.search);
  const initialSeverity = normalizeSeverity(resolvedParams.severity);

  const { events, total } = filterEvents({
    search: initialSearch,
    severity: initialSeverity,
  });

  return (
    <div className={styles.shell}>
      <header className={styles.topBar}>
        <div className={styles.brandGroup}>
          <h1 className={styles.title}>Ops Event Log &amp; Live AI Summary</h1>
          <p className={styles.subtitle}>
            Live operations event feed and AI incident triage
          </p>
        </div>

        <div className={styles.headerMeta}>
          <span className={styles.statusPill}>
            <span>{total} {total === 1 ? "event" : "events"} loaded</span>
          </span>
        </div>
      </header>

      <ErrorBoundary scopeName="Operations Workspace">
        <Suspense
          fallback={
            <main id="workspace-main" className={styles.emptyBanner}>
              Initializing event workspace...
            </main>
          }
        >
          <EventWorkspace
            initialEvents={events}
            initialTotal={total}
            initialSearch={initialSearch}
            initialSeverity={initialSeverity}
          />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}
