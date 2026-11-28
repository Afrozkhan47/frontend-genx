"use client";

import React, { useEffect } from "react";
import { logEvent } from "@/lib/logger";

interface RouteErrorProps {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}

/**
 * Functional Next.js App Router error boundary catching unhandled route rendering errors.
 *
 * @param props.error - Caught runtime error instance.
 * @param props.reset - Recovery callback provided by Next.js to retry rendering the segment.
 * @returns Accessible error fallback panel with retry action.
 */
export default function RouteError({ error, reset }: RouteErrorProps) {
  useEffect(() => {
    logEvent("error", "Unhandled route error boundary triggered", {
      scope: "RouteError",
      details: {
        message: error.message,
        digest: error.digest,
      },
    });
  }, [error]);

  return (
    <main
      role="alert"
      style={{
        minBlockSize: "100dvh",
        display: "grid",
        placeItems: "center",
        padding: "1.5rem",
      }}
    >
      <div
        style={{
          maxInlineSize: "34rem",
          padding: "1.5rem",
          borderRadius: "0.875rem",
          background: "rgba(15, 23, 42, 0.85)",
          border: "1px solid rgba(248, 113, 113, 0.55)",
        }}
      >
        <h1 style={{ margin: "0 0 0.5rem", fontSize: "1.25rem" }}>Workspace failed to load</h1>
        <p style={{ margin: "0 0 1rem", color: "#cbd5e1", fontSize: "0.9375rem" }}>
          {error.message || "An unexpected error occurred while initializing the operations workspace."}
        </p>
        <button
          type="button"
          onClick={reset}
          style={{
            minBlockSize: "2.75rem",
            padding: "0.5rem 1rem",
            borderRadius: "0.5rem",
            border: "1px solid rgba(125, 211, 252, 0.6)",
            background: "rgba(14, 165, 233, 0.2)",
            color: "#f1f5f9",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Retry workspace
        </button>
      </div>
    </main>
  );
}
