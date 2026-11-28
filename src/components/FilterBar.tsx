"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import type { EventsFilterParams, SeverityFilter } from "@/lib/events";
import { useRenderBadge } from "@/lib/useRenderBadge";
import styles from "./Workspace.module.css";

interface FilterBarProps {
  readonly committedSearch: string;
  readonly committedSeverity: SeverityFilter;
  readonly totalCount: number;
  readonly isLoading: boolean;
  readonly onCommitFilters: (next: EventsFilterParams) => void;
}

const SEARCH_DEBOUNCE_MS = 280;

/**
 * Isolated search and severity filter bar.
 * Owns immediate controlled input state so keystrokes never re-render the 500-row
 * event list or AI summary drawer, committing debounced changes upward to URL state.
 *
 * @param props.committedSearch - Active search value reflected in URL query params.
 * @param props.committedSeverity - Active severity filter reflected in URL query params.
 * @param props.totalCount - Number of matching events currently loaded.
 * @param props.isLoading - Whether an `/api/events` request is currently in flight.
 * @param props.onCommitFilters - Stable callback committing normalized filters to URL history.
 * @returns Memoized accessible filter toolbar.
 */
export const FilterBar = React.memo(function FilterBar({
  committedSearch,
  committedSeverity,
  totalCount,
  isLoading,
  onCommitFilters,
}: FilterBarProps) {
  const searchInputId = useId();
  const severitySelectId = useId();
  const searchHintId = useId();

  const [inputValue, setInputValue] = useState(committedSearch);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastEmittedSearchRef = useRef(committedSearch);
  const committedSeverityRef = useRef(committedSeverity);
  committedSeverityRef.current = committedSeverity;

  const badgeRef = useRenderBadge("Filter renders");

  // Synchronize input text only when committedSearch changes externally (e.g. Back/Forward navigation),
  // ignoring echoes of commits initiated by this FilterBar so cursor/trailing spaces stay intact.
  useEffect(() => {
    if (committedSearch !== lastEmittedSearchRef.current) {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      lastEmittedSearchRef.current = committedSearch;
      setInputValue(committedSearch);
    }
  }, [committedSearch]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  function commitSearchImmediately(rawValue: string): void {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    const normalized = rawValue.trim();
    lastEmittedSearchRef.current = normalized;
    onCommitFilters({
      search: normalized,
      severity: committedSeverityRef.current,
    });
  }

  function handleSearchChange(event: React.ChangeEvent<HTMLInputElement>): void {
    const nextValue = event.target.value;
    setInputValue(nextValue);

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      const normalized = nextValue.trim();
      lastEmittedSearchRef.current = normalized;
      onCommitFilters({
        search: normalized,
        severity: committedSeverityRef.current,
      });
    }, SEARCH_DEBOUNCE_MS);
  }

  function handleSeverityChange(event: React.ChangeEvent<HTMLSelectElement>): void {
    const nextSeverity = event.target.value as SeverityFilter;
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    const normalized = inputValue.trim();
    lastEmittedSearchRef.current = normalized;
    onCommitFilters({
      search: normalized,
      severity: nextSeverity,
    });
  }

  function handleFormSubmit(event: React.FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    commitSearchImmediately(inputValue);
  }

  function handleClearFilters(): void {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    setInputValue("");
    lastEmittedSearchRef.current = "";
    onCommitFilters({
      search: "",
      severity: "all",
    });
  }

  const hasActiveFilters = inputValue.trim().length > 0 || committedSeverity !== "all";

  return (
    <form className={styles.filterBar} onSubmit={handleFormSubmit} role="search" aria-label="Event filters">
      <div className={styles.filterControls}>
        <div className={`${styles.fieldGroup} ${styles.searchFieldGroup}`}>
          <label htmlFor={searchInputId} className={styles.fieldLabel}>
            Search events
          </label>
          <input
            id={searchInputId}
            type="search"
            value={inputValue}
            onChange={handleSearchChange}
            aria-describedby={searchHintId}
            placeholder="Filter by service, title, or ID..."
            className={styles.textInput}
            autoComplete="off"
          />
          <span id={searchHintId} className="visuallyHidden">
            Filter by service, title, or ID. Press Enter to apply right away.
          </span>
        </div>

        <div className={`${styles.fieldGroup} ${styles.severityFieldGroup}`}>
          <label htmlFor={severitySelectId} className={styles.fieldLabel}>
            Severity
          </label>
          <select
            id={severitySelectId}
            value={committedSeverity}
            onChange={handleSeverityChange}
            className={styles.selectInput}
          >
            <option value="all">All Severities</option>
            <option value="info">Info</option>
            <option value="warning">Warning</option>
            <option value="critical">Critical</option>
          </select>
        </div>

        <button
          type="button"
          onClick={handleClearFilters}
          disabled={!hasActiveFilters}
          className={styles.clearButton}
        >
          Reset
        </button>
      </div>

      <div className={styles.filterMetaRow}>
        <div aria-live="polite">
          Showing <strong>{totalCount}</strong> {totalCount === 1 ? "event" : "events"}
          {committedSearch ? ` matching "${committedSearch}"` : ""}
          {committedSeverity !== "all" ? ` (${committedSeverity})` : ""}
        </div>

        <div className={styles.counterRow}>
          {isLoading && (
            <span className={styles.loadingTrack}>
              <span className={styles.pulseDotLight} aria-hidden="true" />
              <span>Refreshing feed</span>
            </span>
          )}
          <span ref={badgeRef} className={styles.renderBadge} data-testid="filter-render-count">
            Filter renders: 1
          </span>
        </div>
      </div>
    </form>
  );
});
