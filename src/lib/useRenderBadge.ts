"use client";

import { useEffect, useRef, type MutableRefObject } from "react";

/**
 * Tracks actual component render counts without causing SSR/React 18 Strict Mode hydration mismatches.
 * Initial HTML stays deterministic (`"<label>: 1"`), and post-commit DOM text updates avoid extra re-renders.
 *
 * @param label - Prefix displayed inside the badge element.
 * @returns Ref to attach directly to the render-counter span.
 */
export function useRenderBadge(label: string): MutableRefObject<HTMLSpanElement | null> {
  const renderCount = useRef(0);
  renderCount.current += 1;

  const badgeRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (badgeRef.current) {
      badgeRef.current.textContent = `${label}: ${renderCount.current}`;
    }
  });

  return badgeRef;
}
