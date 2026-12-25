import { apiEndpoint } from './apiUrl';

/** One column of the GitHub calendar. `days` starts on Sunday and can be short at either end. */
export interface ContributionWeek {
  readonly start: string;
  readonly days: readonly number[];
}

export interface ContributionSummary {
  readonly weeks: readonly ContributionWeek[];
  readonly total: number;
  /** The month the first shown week starts in, for example "May". */
  readonly since: string;
}

/** Six months. Most of the year's activity is recent, and a full year would show an empty half. */
export const SHOWN_WEEKS = 26;

// The graph sits on the first screen with its size held, so a late answer moves nothing.
// A cold Render API takes a while to wake. Twenty seconds covers a short sleep and gives up on a
// long one.
export const CONTRIBUTIONS_TIMEOUT_MS = 20_000;

const isCount = <T>(n: T): n is T & number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 0;

function parseWeek<T>(item: T): ContributionWeek | null {
  if (typeof item !== 'object' || item === null) return null;
  const start: unknown = 'start' in item ? item.start : undefined;
  const days: unknown = 'days' in item ? item.days : undefined;
  // summarize() names the month from `start`, so a date it cannot read is malformed here.
  if (typeof start !== 'string' || Number.isNaN(Date.parse(`${start}T00:00:00Z`))) return null;
  if (!Array.isArray(days) || !days.every(isCount)) return null;
  return { start, days };
}

/** Turns a GET /api/v1/contributions body into weeks. Null when anything in it is malformed. */
function parseWeeks<T>(input: T): readonly ContributionWeek[] | null {
  if (typeof input !== 'object' || input === null) return null;
  const list: unknown = 'weeks' in input ? input.weeks : undefined;
  if (!Array.isArray(list) || list.length === 0) return null;
  const weeks = list.map(parseWeek);
  return weeks.every((week) => week !== null) ? weeks : null;
}

export interface ContributionsDeps {
  readonly fetch: typeof fetch;
  /** Base URL of the Go API. Empty means none is configured. */
  readonly apiUrl: string;
}

/** The calendar from the API, or null on any failure, so the caller can drop the graph. */
export async function fetchContributions(
  deps: ContributionsDeps,
): Promise<readonly ContributionWeek[] | null> {
  if (deps.apiUrl === '') return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CONTRIBUTIONS_TIMEOUT_MS);
  try {
    const response = await deps.fetch(apiEndpoint(deps.apiUrl, '/api/v1/contributions'), {
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const body: unknown = await response.json();
    return parseWeeks(body);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** The last `shown` weeks and their total. Null when they hold nothing worth showing. */
export function summarize(
  weeks: readonly ContributionWeek[],
  shown: number = SHOWN_WEEKS,
): ContributionSummary | null {
  const recent = weeks.slice(-shown);
  const first = recent.at(0);
  const total = recent.reduce((sum, w) => sum + w.days.reduce((a, b) => a + b, 0), 0);
  if (!first || total === 0) return null;
  const since = new Date(`${first.start}T00:00:00Z`).toLocaleString('en-US', {
    month: 'long',
    timeZone: 'UTC',
  });
  return { weeks: recent, total, since };
}

// Upper bounds (exclusive) of the four lighter shades. A count past the last is darkest.
const LIGHT_BELOW = 4;
const MEDIUM_BELOW = 10;
const STRONG_BELOW = 25;
const STRONG = 3;
const DARKEST = 4;

/** The shade of a day's square, on GitHub's five-step scale. */
export function level(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count === 0) return 0;
  if (count < LIGHT_BELOW) return 1;
  if (count < MEDIUM_BELOW) return 2;
  if (count < STRONG_BELOW) return STRONG;
  return DARKEST;
}
