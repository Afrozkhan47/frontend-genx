"use client";

import React from "react";
import type { SystemEvent } from "@/lib/mockData";
import { ErrorBoundary } from "./ErrorBoundary";
import { HeavyPayloadFormatter } from "./HeavyPayloadFormatter";
import { StreamingSummaryOutput } from "./StreamingSummaryOutput";
import styles from "./Workspace.module.css";

interface IncidentDrawerProps {
  readonly selectedEvent: SystemEvent | null;
  readonly selectionNonce: number;
  readonly abortEpoch: number;
}

/**
 * Right-hand incident inspection drawer.
 * Memoized around selection identity so token streaming inside StreamingSummaryOutput
 * leaves both IncidentDrawer and HeavyPayloadFormatter un-rendered.
 *
 * @param props.selectedEvent - Selected event metadata and raw payload.
 * @param props.selectionNonce - Trigger counter identifying each discrete user selection.
 * @param props.abortEpoch - Filter change counter aborting active streams when filters change.
 * @returns Accessible aside landmark housing summary output and raw payload inspection.
 */
export const IncidentDrawer = React.memo(function IncidentDrawer({
  selectedEvent,
  selectionNonce,
  abortEpoch,
}: IncidentDrawerProps) {
  return (
    <aside className={styles.rightPane} aria-label="Incident analysis drawer">
      <div className={styles.drawerHeader}>
        <h2 className={styles.drawerTitle}>
          {selectedEvent ? `Analysis: ${selectedEvent.id}` : "Incident Summary"}
        </h2>
        {selectedEvent && (
          <span className={styles.drawerSubmeta}>
            Service: <strong>{selectedEvent.service}</strong>
          </span>
        )}
      </div>

      <ErrorBoundary scopeName="AI Summary Stream">
        <StreamingSummaryOutput
          selectedEvent={selectedEvent}
          selectionNonce={selectionNonce}
          abortEpoch={abortEpoch}
        />
      </ErrorBoundary>

      <ErrorBoundary scopeName="Payload Formatter">
        <HeavyPayloadFormatter rawPayload={selectedEvent?.rawPayload ?? "{}"} />
      </ErrorBoundary>
    </aside>
  );
});
