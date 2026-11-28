import { NextRequest, NextResponse } from "next/server";
import { filterEvents, normalizeSearch, normalizeSeverity } from "@/lib/events";

/**
 * Handles filtered event queries with simulated network jitter to exercise
 * client-side debouncing and AbortController race-condition guards.
 *
 * @param request - Incoming GET request containing optional `search` and `severity` query params.
 * @returns JSON response with filtered `events` and `total`.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const search = normalizeSearch(searchParams.get("search"));
  const severity = normalizeSeverity(searchParams.get("severity"));

  // Simulate realistic network jitter (150ms - 550ms) so out-of-order responses happen naturally
  const delay = 150 + Math.floor(Math.random() * 400);
  await new Promise((r) => setTimeout(r, delay));

  const result = filterEvents({ search, severity });

  return NextResponse.json(result);
}
