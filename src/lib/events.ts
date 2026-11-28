import { ALL_EVENTS, type Severity, type SystemEvent } from "@/lib/mockData";

export type SeverityFilter = "all" | Severity;

export interface EventsFilterParams {
  readonly search: string;
  readonly severity: SeverityFilter;
}

export interface FilteredEventsResult {
  readonly events: SystemEvent[];
  readonly total: number;
}

const VALID_SEVERITIES: ReadonlySet<string> = new Set<SeverityFilter>([
  "all",
  "info",
  "warning",
  "critical",
]);

/**
 * Normalizes untrusted query parameter input into a valid SeverityFilter value.
 * Falls back to "all" so invalid URL query strings cannot break filtering.
 *
 * @param rawSeverity - Raw query value from Next.js searchParams or URLSearchParams.
 * @returns Validated severity filter string.
 */
export function normalizeSeverity(rawSeverity: string | string[] | undefined | null): SeverityFilter {
  const candidate = Array.isArray(rawSeverity) ? rawSeverity[0] : rawSeverity;
  if (candidate && VALID_SEVERITIES.has(candidate)) {
    return candidate as SeverityFilter;
  }
  return "all";
}

/**
 * Extracts a normalized single search string from Next.js route searchParams values.
 *
 * @param rawSearch - Raw search parameter from App Router searchParams.
 * @returns Trimmed string or empty string when absent.
 */
export function normalizeSearch(rawSearch: string | string[] | undefined | null): string {
  const candidate = Array.isArray(rawSearch) ? rawSearch[0] : rawSearch;
  return (candidate ?? "").trim();
}

/**
 * Builds a deterministic query string omitting default filter values so URLs stay clean.
 *
 * @param params - Active search and severity filters.
 * @returns Query string prefixed with "?" when non-empty, otherwise "".
 */
export function buildEventsQueryString(params: EventsFilterParams): string {
  const urlParams = new URLSearchParams();
  const normalizedSearch = params.search.trim();

  if (normalizedSearch.length > 0) {
    urlParams.set("search", normalizedSearch);
  }
  if (params.severity !== "all") {
    urlParams.set("severity", params.severity);
  }

  const serialized = urlParams.toString();
  return serialized.length > 0 ? `?${serialized}` : "";
}

/**
 * Computes a stable key representing a filter pair for cache/dedup checks.
 *
 * @param params - Active search and severity filters.
 * @returns Null-byte separated composite key.
 */
export function getFilterKey(params: EventsFilterParams): string {
  return `${params.search.trim()}\0${params.severity}`;
}

/**
 * Filters system events consistently across Server Components and API Route Handlers.
 * Keeping this pure and shared guarantees identical initial SSR and client refetch semantics.
 *
 * @param params - Normalized search and severity filters.
 * @returns Matching events array and total count.
 */
export function filterEvents(params: EventsFilterParams): FilteredEventsResult {
  const normalizedSearch = params.search.toLowerCase().trim();
  const normalizedSeverity = params.severity;

  const filtered = ALL_EVENTS.filter((evt) => {
    const matchesSeverity = normalizedSeverity === "all" || evt.severity === normalizedSeverity;
    const matchesSearch =
      normalizedSearch.length === 0 ||
      evt.title.toLowerCase().includes(normalizedSearch) ||
      evt.service.toLowerCase().includes(normalizedSearch) ||
      evt.id.toLowerCase().includes(normalizedSearch);

    return matchesSeverity && matchesSearch;
  });

  return {
    events: filtered,
    total: filtered.length,
  };
}

/**
 * Formats an ISO-8601 timestamp deterministically in UTC so SSR and client output match byte-for-byte.
 *
 * @param isoTimestamp - Event ISO timestamp string.
 * @returns Compact UTC display timestamp (YYYY-MM-DD HH:mm:ss UTC).
 */
export function formatUtcTimestamp(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return isoTimestamp;
  }
  return `${date.toISOString().slice(0, 19).replace("T", " ")} UTC`;
}
