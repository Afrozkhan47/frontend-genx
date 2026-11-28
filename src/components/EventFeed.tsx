"use client";

import React from "react";
import type { SystemEvent } from "@/lib/mockData";
import { useRenderBadge } from "@/lib/useRenderBadge";
import { EventRow } from "./EventRow";
import styles from "./Workspace.module.css";

interface EventFeedProps {
  readonly events: readonly SystemEvent[];
  readonly selectedEventId: string | null;
  readonly errorMessage: string | null;
  readonly onSelectEvent: (event: SystemEvent) => void;
  readonly onRetryFetch: () => void;
}

/**
 * Memoized event log feed displaying up to 500 events.
 * Completely decoupled from AI token streaming state so token chunks never trigger list re-renders.
 */
export const EventFeed = React.memo(function EventFeed({
  events,
  selectedEventId,
  errorMessage,
  onSelectEvent,
  onRetryFetch,
}: EventFeedProps) {
  const badgeRef = useRenderBadge("Feed renders");

  return (
    <>
      <div className={styles.feedHeader}>
        <h2 id="event-feed-heading" tabIndex={-1} className={styles.sectionHeading}>
          System Event Feed
        </h2>
        <span ref={badgeRef} className={styles.renderBadge} data-testid="feed-render-count">
          Feed renders: 1
        </span>
      </div>

      <div className={styles.feedScroller}>
        {errorMessage && (
          <div role="alert" className={styles.alertBanner}>
            <span>{errorMessage}</span>
            <button type="button" onClick={onRetryFetch} className={styles.actionButton}>
              Retry
            </button>
          </div>
        )}

        {!errorMessage && events.length === 0 ? (
          <div className={styles.emptyBanner}>
            No events matched the current filter criteria. Adjust search terms or reset severity.
          </div>
        ) : (
          <ul className={styles.eventList} aria-labelledby="event-feed-heading">
            {events.map((evt) => (
              <EventRow
                key={evt.id}
                event={evt}
                isSelected={selectedEventId === evt.id}
                onSelect={onSelectEvent}
              />
            ))}
          </ul>
        )}
      </div>
    </>
  );
});
