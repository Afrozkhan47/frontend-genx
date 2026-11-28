"use client";

import React, { useMemo } from "react";
import { useRenderBadge } from "@/lib/useRenderBadge";
import styles from "./Workspace.module.css";

interface HeavyPayloadFormatterProps {
  readonly rawPayload: string;
}

/**
 * Simulates an expensive syntax-highlighting / payload formatting step (~12ms synchronous work).
 * Wrapped in React.memo and keyed strictly on `rawPayload` so live AI token updates in
 * sibling StreamingSummaryOutput never re-run this CPU work or trigger drawer jank.
 */
export const HeavyPayloadFormatter = React.memo(function HeavyPayloadFormatter({
  rawPayload,
}: HeavyPayloadFormatterProps) {
  const badgeRef = useRenderBadge("Formatter renders");

  const checksum = useMemo(() => {
    const start = performance.now();
    let spin = 0;
    while (performance.now() - start < 12) {
      spin = (spin + 1) % 1000;
    }

    // Keep checksum deterministic across SSR and hydration after the 12ms formatting pass.
    void spin;
    let hash = 0;
    for (let i = 0; i < rawPayload.length; i += 1) {
      hash = (hash + rawPayload.charCodeAt(i)) % 1000;
    }
    return hash;
  }, [rawPayload]);

  return (
    <section className={styles.darkCard} data-checksum={checksum} aria-label="Raw Telemetry Payload">
      <details open className={styles.detailsBlock}>
        <summary className={styles.detailsSummary}>
          <span className={styles.detailsTitleGroup}>
            <svg
              className={styles.chevronIcon}
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M6 4l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>Raw Telemetry Payload</span>
          </span>
          <span ref={badgeRef} className={styles.renderBadge} data-testid="formatter-render-count">
            Formatter renders: 1
          </span>
        </summary>
        <pre className={styles.codeBlock}>{rawPayload}</pre>
      </details>
    </section>
  );
});
