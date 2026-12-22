import { apiEndpoint } from './apiUrl';

// Workers static assets cap one file at 25 MiB and WebGL.data.unityweb is 51 MB, so the
// build does not ship with the site. The Go API reads the newest Production WebGL release
// from the private Golem-Miners repo, checks it, and serves four files under the release
// tag. These modules are the browser's only door to that: the token stays in the API.

export const BUILD_ROOT = '/api/v1/golem-miners';

export const HTTP_OK = 200;
export const HTTP_NOT_FOUND = 404;
export const HTTP_BAD_GATEWAY = 502;
export const HTTP_UNAVAILABLE = 503;

// A cold Render instance wakes in about 30 seconds and then downloads and checks the zip,
// and the first visitor after a release waits for both. Only the wait for headers counts.
export const GOLEM_TIMEOUT_MS = 120_000;

// The release tags the API accepts. Anything else never reaches the API.
export const TAG = /^webgl-v[A-Za-z0-9._-]{1,120}$/;

export interface GolemDeps {
  readonly fetch: typeof fetch;
  /** Base URL of the Go API. Empty means none is configured. */
  readonly apiUrl: string;
}

export interface GolemRequest {
  readonly url: string;
  readonly init: RequestInit;
}

/** fetch() with a timer that covers the wait for headers only, not the body stream. */
export async function fetchWithin(deps: GolemDeps, request: GolemRequest): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GOLEM_TIMEOUT_MS);
  try {
    return await deps.fetch(request.url, { ...request.init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export type UnavailableStatus =
  typeof HTTP_NOT_FOUND | typeof HTTP_BAD_GATEWAY | typeof HTTP_UNAVAILABLE;

export function unavailable(status: UnavailableStatus, message: string): Response {
  return new Response(message, {
    status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

export function buildUrl(deps: GolemDeps, path: string): string {
  return apiEndpoint(deps.apiUrl, `${BUILD_ROOT}${path}`);
}
