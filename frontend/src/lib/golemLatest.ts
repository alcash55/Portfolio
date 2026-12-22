import {
  fetchWithin,
  HTTP_BAD_GATEWAY,
  HTTP_UNAVAILABLE,
  TAG,
  buildUrl,
  unavailable,
  type GolemDeps,
} from './golemShared';

const LATEST_FRESH_MS = 60_000;
const LATEST_BROWSER_SECONDS = 60;
// Failed answers must not stick. A browser that got a stale copy asks again soon.
const LATEST_STALE_BROWSER_SECONDS = 10;

/** What the launcher needs to pick a build. */
export interface GolemLatest {
  tag: string;
  version: string;
  builtAt: string;
}

/**
 * Keeps only the fields the launcher uses, and only when the tag is one this Worker would
 * serve. Anything else is treated as a failed answer.
 */
export function parseGolemLatest<T>(value: T): GolemLatest | null {
  if (typeof value !== 'object' || value === null) return null;
  const tag: unknown = 'tag' in value ? value.tag : undefined;
  const version: unknown = 'version' in value ? value.version : undefined;
  const builtAt: unknown = 'builtAt' in value ? value.builtAt : undefined;
  if (typeof tag !== 'string' || !TAG.test(tag)) return null;
  if (typeof version !== 'string' || typeof builtAt !== 'string') return null;
  return { tag, version, builtAt };
}

/** The slice of the Workers Cache API this module uses. */
export interface EdgeCache {
  match(key: string): Promise<Response | undefined>;
  put(key: string, response: Response): Promise<void>;
}

export interface GolemLatestDeps extends GolemDeps {
  /** Per-datacenter cache. Undefined where there is none, such as plain Node. */
  readonly cache: EdgeCache | undefined;
  readonly now: () => number;
}

const FETCHED_AT = 'X-Golem-Fetched-At';

function latestResponse(latest: GolemLatest, browserSeconds: number): Response {
  return new Response(JSON.stringify(latest), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': `public, max-age=${browserSeconds}`,
    },
  });
}

interface SavedLatest {
  readonly latest: GolemLatest;
  readonly savedAt: number;
}

/** The last copy in the edge cache, or null when there is none or it cannot be read. */
async function readSaved(deps: GolemLatestDeps, url: string): Promise<SavedLatest | null> {
  try {
    const hit = await deps.cache?.match(url);
    if (!hit) return null;
    const latest = parseGolemLatest(await hit.json());
    return latest ? { latest, savedAt: Number(hit.headers.get(FETCHED_AT)) } : null;
  } catch {
    return null;
  }
}

interface StoredLatest {
  readonly url: string;
  readonly fresh: GolemLatest;
}

async function storeLatest(deps: GolemLatestDeps, entry: StoredLatest): Promise<void> {
  const { url, fresh } = entry;
  // Cache-Control keeps the entry long enough to serve as the fallback, and
  // X-Golem-Fetched-At is what decides whether it is still fresh.
  const copy = new Response(JSON.stringify(fresh), {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=86400',
      [FETCHED_AT]: String(deps.now()),
    },
  });
  try {
    await deps.cache?.put(url, copy);
  } catch {
    // A failed cache write only costs the next visitor a refetch.
    return;
  }
}

/** The API's newest build, stored for the next visitor. Null on any failure. */
async function fetchFresh(deps: GolemLatestDeps, url: string): Promise<GolemLatest | null> {
  try {
    const upstream = await fetchWithin(deps, { url, init: {} });
    if (!upstream.ok) {
      await upstream.body?.cancel();
      return null;
    }
    const fresh = parseGolemLatest(await upstream.json());
    if (fresh) await storeLatest(deps, { url, fresh });
    return fresh;
  } catch {
    // Fall through to the saved copy.
    return null;
  }
}

/**
 * The newest build for the launcher. A copy under a minute old is reused so visitors do not
 * each wake Render. When the API fails, the last good copy is served instead, however old,
 * because the build it names is still being served from the API's disk or the edge cache.
 */
export async function serveGolemLatest(deps: GolemLatestDeps): Promise<Response> {
  if (deps.apiUrl === '') return unavailable(HTTP_UNAVAILABLE, 'Build unavailable');
  const url = buildUrl(deps, '/latest');

  const saved = await readSaved(deps, url);
  if (saved && deps.now() - saved.savedAt < LATEST_FRESH_MS) {
    return latestResponse(saved.latest, LATEST_BROWSER_SECONDS);
  }

  const fresh = await fetchFresh(deps, url);
  if (fresh) return latestResponse(fresh, LATEST_BROWSER_SECONDS);
  return saved
    ? latestResponse(saved.latest, LATEST_STALE_BROWSER_SECONDS)
    : unavailable(HTTP_BAD_GATEWAY, 'Build unavailable');
}

function isEdgeCache<T>(value: T): value is T & EdgeCache {
  return (
    typeof value === 'object' &&
    value !== null &&
    'match' in value &&
    typeof value.match === 'function' &&
    'put' in value &&
    typeof value.put === 'function'
  );
}

/** The Workers default cache, or undefined outside a Worker. */
export function defaultEdgeCache(): EdgeCache | undefined {
  const storage: unknown = Reflect.get(globalThis, 'caches');
  const fallback: unknown =
    typeof storage === 'object' && storage !== null && 'default' in storage
      ? storage.default
      : undefined;
  return isEdgeCache(fallback) ? fallback : undefined;
}
