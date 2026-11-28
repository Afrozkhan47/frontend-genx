import React from "react";
import type { Severity } from "@/lib/mockData";
import styles from "./Workspace.module.css";

interface SeverityBadgeProps {
  readonly severity: Severity;
}

/**
 * Renders an accessible severity indicator pairing distinct geometric SVG icons
 * with text labels so status is never communicated through color alone.
 *
 * @param props.severity - Event severity level.
 * @returns Styled badge element.
 */
export const SeverityBadge = React.memo(function SeverityBadge({ severity }: SeverityBadgeProps) {
  const badgeClass =
    severity === "critical"
      ? styles.severityCritical
      : severity === "warning"
        ? styles.severityWarning
        : styles.severityInfo;

  return (
    <span className={`${styles.severityBadge} ${badgeClass}`}>
      {severity === "critical" && (
        <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
          <path d="M5.1 1.5h5.8l3.6 3.6v5.8l-3.6 3.6H5.1L1.5 10.9V5.1L5.1 1.5zM7.25 4.5v4.5h1.5V4.5h-1.5zm0 6v1.5h1.5V10.5h-1.5z" />
        </svg>
      )}
      {severity === "warning" && (
        <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
          <path d="M8 1.5L15 14H1L8 1.5zm-.75 4.5v4h1.5V6h-1.5zm0 5.25v1.5h1.5v-1.5h-1.5z" />
        </svg>
      )}
      {severity === "info" && (
        <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
          <path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zm-.75 3.25h1.5v1.5h-1.5v-1.5zm0 2.75h1.5v4.25h-1.5V7.5z" />
        </svg>
      )}
      <span>{severity}</span>
    </span>
  );
});
