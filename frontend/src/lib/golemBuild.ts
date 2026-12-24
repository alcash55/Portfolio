import {
  fetchWithin,
  HTTP_BAD_GATEWAY,
  HTTP_NOT_FOUND,
  HTTP_OK,
  HTTP_UNAVAILABLE,
  TAG,
  buildUrl,
  unavailable,
  type GolemDeps,
} from './golemShared';

// The tag is in every file URL, so a cached copy can never be the wrong build and one year
// is safe. Only latest.json is short-lived, which is how a new build reaches players.
const FILE_CACHE_SECONDS = 31_536_000;
// In cacheTtlByStatus a negative value means Cloudflare does not cache the response at all.
const NO_EDGE_CACHE = -1;

interface GolemFile {
  contentType: string;
  encoding: 'gzip' | undefined;
}

// Unity wrote the .unityweb files gzipped. The loader fetches them as plain URLs and
// relies on Content-Encoding to inflate them, so the header has to reach the browser.
const FILES: Record<string, GolemFile> = {
  'WebGL.data.unityweb': { contentType: 'application/octet-stream', encoding: 'gzip' },
  'WebGL.framework.js.unityweb': { contentType: 'application/javascript', encoding: 'gzip' },
  'WebGL.wasm.unityweb': { contentType: 'application/wasm', encoding: 'gzip' },
  'WebGL.loader.js': { contentType: 'application/javascript', encoding: undefined },
};

export interface GolemBuildFile extends GolemFile {
  tag: string;
  name: string;
}

/**
 * Reads the splat of /play/golem-miners/Build/<tag>/<file>. Returns null for anything but
 * a release tag and one of the four Unity files, so the route cannot proxy arbitrary paths.
 */
export function golemBuildFile(splat: string): GolemBuildFile | null {
  const parts = splat.split('/');
  if (parts.length !== 2) return null;
  const [tag = '', name = ''] = parts;
  if (!TAG.test(tag) || !Object.hasOwn(FILES, name)) return null;
  const file = FILES[name];
  return file ? { tag, name, ...file } : null;
}

/** Cloudflare's fetch options. The DOM `RequestInit` type does not know `cf`. */
interface EdgeRequestInit extends RequestInit {
  cf?: { cacheEverything: boolean; cacheTtlByStatus: Record<string, number> };
}

/** Cloudflare's response option. The DOM `ResponseInit` type does not know `encodeBody`. */
interface EdgeResponseInit extends ResponseInit {
  encodeBody?: 'automatic' | 'manual';
}

async function fetchBuildFile(file: GolemBuildFile, deps: GolemDeps): Promise<Response | null> {
  // The API sends the stored gzip as opaque octet-stream bytes with no
  // Content-Encoding, because fetch() inflates anything labeled gzip, even with an
  // explicit Accept-Encoding. The encoding is declared by the caller instead.
  // cacheEverything keeps the 51 MB file at the edge so Render sends it about once
  // per build. cacheTtl would apply to every status and pin a 404 or 502 for a year, so the
  // year is set for 2xx only and a negative TTL tells Cloudflare not to cache anything else.
  const init: EdgeRequestInit = {
    cf: {
      cacheEverything: true,
      cacheTtlByStatus: { '200-299': FILE_CACHE_SECONDS, '300-599': NO_EDGE_CACHE },
    },
  };
  try {
    return await fetchWithin(deps, {
      url: buildUrl(deps, `/builds/${file.tag}/${file.name}`),
      init,
    });
  } catch {
    return null;
  }
}

function fileHeaders(file: GolemBuildFile, upstream: Response): Headers {
  const headers = new Headers({
    'Content-Type': file.contentType,
    'Cache-Control': `public, max-age=${FILE_CACHE_SECONDS}, immutable`,
    'X-Content-Type-Options': 'nosniff',
  });
  // Unity's loader keeps the data file in IndexedDB keyed on these, so a new build replaces it.
  for (const name of ['ETag', 'Last-Modified', 'Content-Length']) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (file.encoding) headers.set('Content-Encoding', file.encoding);
  return headers;
}

/** Streams one file of a build from the API, with the headers Unity's loader needs. */
export async function serveGolemBuildFile(splat: string, deps: GolemDeps): Promise<Response> {
  const file = golemBuildFile(splat);
  if (!file) return unavailable(HTTP_NOT_FOUND, 'Not found');
  if (deps.apiUrl === '') return unavailable(HTTP_UNAVAILABLE, 'Build unavailable');

  const upstream = await fetchBuildFile(file, deps);
  if (!upstream) return unavailable(HTTP_BAD_GATEWAY, 'Build unavailable');
  if (!upstream.ok || !upstream.body) {
    await upstream.body?.cancel();
    const status = upstream.status === HTTP_NOT_FOUND ? HTTP_NOT_FOUND : HTTP_BAD_GATEWAY;
    return unavailable(status, 'Build unavailable');
  }

  // encodeBody manual: the bytes are already gzipped, so the runtime must not compress them again.
  const init: EdgeResponseInit = {
    status: HTTP_OK,
    headers: fileHeaders(file, upstream),
    encodeBody: 'manual',
  };
  return new Response(upstream.body, init);
}
