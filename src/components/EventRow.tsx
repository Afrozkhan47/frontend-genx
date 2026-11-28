"use client";

import React from "react";
import type { SystemEvent } from "@/lib/mockData";
import { formatUtcTimestamp } from "@/lib/events";
import { SeverityBadge } from "./SeverityBadge";
import styles from "./Workspace.module.css";

interface EventRowProps {
  readonly event: SystemEvent;
  readonly isSelected: boolean;
  readonly onSelect: (event: SystemEvent) => void;
}

/**
 * Memoized single event row. Only the previously selected and newly selected rows
 * re-render on selection changes; streaming summary chunks never touch rows.
 *
 * @param props.event - System event record.
 * @param props.isSelected - Whether this event is currently inspected in the AI drawer.
 * @param props.onSelect - Stable row selection handler.
 * @returns Accessible list item containing a native button.
 */
export const EventRow = React.memo(function EventRow({ event, isSelected, onSelect }: EventRowProps) {
  return (
    <li className={styles.eventItem}>
      <button
        type="button"
        onClick={() => onSelect(event)}
        aria-pressed={isSelected}
        className={`${styles.eventButton} ${isSelected ? styles.eventButtonSelected : ""}`}
      >
        <div className={styles.eventMain}>
          <div className={styles.eventTitle}>{event.title}</div>
          <div className={styles.eventMeta}>
            {event.id} · {formatUtcTimestamp(event.timestamp)}
          </div>
        </div>
        <SeverityBadge severity={event.severity} />
      </button>
    </li>
  );
});
