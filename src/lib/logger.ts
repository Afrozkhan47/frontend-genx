export type LogLevel = "info" | "warn" | "error";

export interface LogContext {
  readonly scope: string;
  readonly details?: Record<string, unknown>;
}

/**
 * Emits a structured diagnostic entry using leveled console channels.
 * Keeps browser and server telemetry uniform while suppressing non-critical noise in production.
 *
 * @param level - Severity of the log entry.
 * @param message - Concise human-readable description of the event.
 * @param context - Structured scope and optional metadata for debugging.
 */
export function logEvent(level: LogLevel, message: string, context: LogContext): void {
  const payload = {
    timestamp: new Date().toISOString(),
    level,
    scope: context.scope,
    message,
    ...(context.details ? { details: context.details } : {}),
  };

  if (level === "error") {
    console.error(JSON.stringify(payload));
    return;
  }

  if (level === "warn") {
    console.warn(JSON.stringify(payload));
    return;
  }

  if (process.env.NODE_ENV !== "production") {
    console.info(JSON.stringify(payload));
  }
}
