import type { PostHogConfig } from 'posthog-js';
import { analyticsSdkConfig } from './analyticsSdkConfig';
import { browserTrafficType, type TrafficType } from './trafficType';

export type { TrafficType };

/**
 * The site's whole event vocabulary. A frozen map plus the property types below
 * mean a typo in an event name, or the wrong property, fails to compile instead
 * of quietly creating a second event that looks almost like the first.
 *
 * Deliberately small: someone took the resume, someone opened a project, someone
 * wrote a message. A pageview says anyone arrived at all. Everything else is scrolling.
 */
export const ANALYTICS_EVENTS = Object.freeze({
  /** The resume link was clicked. `location` says which one. */
  RESUME_CLICKED: 'resume_clicked',
  /** A link from the home to a project or experience page was clicked. `project` is the slug. */
  PROJECT_OPENED: 'project_opened',
  /** The contact form was submitted and the API accepted it. */
  CONTACT_SUBMITTED: 'contact_submitted',
} as const);

/** Where a "View resume" link sits, so the dashboard can tell the links apart. */
export type ResumeLocation = 'about' | 'footer';

interface EventProperties {
  resume_clicked: { location: ResumeLocation };
  project_opened: { project: string };
  contact_submitted: undefined;
}

export type AnalyticsEvent = keyof EventProperties;

/** Events with no properties take no second argument. */
type CaptureArgs<E extends AnalyticsEvent> = EventProperties[E] extends undefined
  ? [properties?: undefined]
  : [properties: EventProperties[E]];

/** Every property this module sends, so a stray key fails to compile. */
export type SdkProperties = {
  location?: ResumeLocation;
  project?: string;
  $current_url?: string;
  traffic_type?: TrafficType;
};

/** The SDK calls this module makes. The real `posthog` object satisfies it. */
export interface SdkClient {
  init(token: string, config: Partial<PostHogConfig>): unknown;
  capture(event: string, properties?: SdkProperties): unknown;
  /** Attaches properties to every later event. */
  register(properties: SdkProperties): unknown;
}

export interface AnalyticsDeps {
  /** The project token. Absent means analytics is off and the SDK is never fetched. */
  token: string | undefined;
  host: string | undefined;
  /** Fetches the SDK. A dynamic `import()` in production. */
  loadSdk: () => Promise<SdkClient>;
  /** Runs `run` once the browser has spare time. */
  whenIdle: (run: () => void) => void;
  /** True when the visitor asked not to be tracked. Read on every capture. */
  optedOut: () => boolean;
  /** Who is behind this visit. Read once, when the SDK starts. Absent means `visitor`. */
  trafficType?: () => TrafficType;
  /** Warms the connection to the ingest host. Only `start()` calls it, after the opt-out check. */
  preconnect?: (host: string) => void;
}

export interface Analytics {
  readonly enabled: boolean;
  /** How many events wait for the SDK. */
  readonly queued: number;
  /** Schedules the SDK download for an idle moment. Safe to call more than once. */
  start(): void;
  capture<E extends AnalyticsEvent>(event: E, ...args: CaptureArgs<E>): void;
  /** One pageview. The url is taken now, so a queued pageview keeps the page it was for. */
  pageview(url: string): void;
}

// A visitor who clicks around a page whose SDK never arrives (blocked, offline)
// must not grow this list for the whole session.
const QUEUE_LIMIT = 50;

type Queued = { event: string; properties: SdkProperties | undefined };

type LoadState = 'idle' | 'scheduled' | 'ready' | 'failed';

/** Fetches the SDK, then starts it with this site's config and the visit's traffic type. */
async function startSdk(deps: AnalyticsDeps, token: string): Promise<SdkClient> {
  const sdk = await deps.loadSdk();
  sdk.init(token, analyticsSdkConfig(deps.host));
  sdk.register({ traffic_type: deps.trafficType?.() ?? 'visitor' });
  return sdk;
}

export function createAnalytics(deps: AnalyticsDeps): Analytics {
  const { token } = deps;
  const enabled = Boolean(token);
  let state: LoadState = 'idle';
  let client: SdkClient | null = null;
  let queue: Queued[] = [];

  function send(item: Queued) {
    client?.capture(item.event, item.properties);
  }

  function load() {
    if (!token) return;
    startSdk(deps, token)
      .then((sdk) => {
        client = sdk;
        state = 'ready';
        const waiting = queue;
        queue = [];
        waiting.forEach(send);
      })
      .catch(() => {
        // A blocked or failed download costs the measurement, never the page.
        state = 'failed';
        queue = [];
      });
  }

  function enqueueOrSend(event: string, properties: SdkProperties | undefined) {
    if (!enabled || state === 'failed' || deps.optedOut()) return;
    const item = { event, properties };
    if (state === 'ready') send(item);
    else if (queue.length < QUEUE_LIMIT) queue.push(item);
  }

  return {
    enabled,
    get queued() {
      return queue.length;
    },
    start() {
      if (!enabled || state !== 'idle' || deps.optedOut()) return;
      if (deps.host) deps.preconnect?.(deps.host);
      state = 'scheduled';
      deps.whenIdle(load);
    },
    capture(event, ...args) {
      enqueueOrSend(event, args.at(0));
    },
    pageview(url) {
      enqueueOrSend('$pageview', { $current_url: url });
    },
  };
}

/** Do Not Track and Global Privacy Control are both treated as a request not to be measured. */
export function privacyOptOut(signals: {
  doNotTrack?: string | null;
  globalPrivacyControl?: boolean;
}): boolean {
  const dnt = signals.doNotTrack;
  return dnt === '1' || dnt === 'yes' || signals.globalPrivacyControl === true;
}

const DEFAULT_HOST = 'https://us.i.posthog.com';

/** A trimmed, non-blank string env value, or undefined for anything else. */
function envString<E>(env: E, key: string): string | undefined {
  if (typeof env !== 'object' || env === null || !(key in env)) return undefined;
  const value: unknown = Reflect.get(env, key);
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined;
}

/** Reads the two public build-time values. A blank token counts as no token. */
export function readAnalyticsConfig<E>(env: E): {
  token: string | undefined;
  host: string;
} {
  const token = envString(env, 'VITE_POSTHOG_PROJECT_TOKEN');
  const host = envString(env, 'VITE_POSTHOG_HOST')?.replace(/\/+$/, '') ?? DEFAULT_HOST;
  return { token, host };
}

const IDLE_TIMEOUT_MS = 4000;
const IDLE_FALLBACK_MS = 2000;

/** `requestIdleCallback` where it exists, and a short timer on Safari. */
function whenBrowserIdle(run: () => void): void {
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(run, { timeout: IDLE_TIMEOUT_MS });
  } else {
    setTimeout(run, IDLE_FALLBACK_MS);
  }
}

function browserOptedOut(): boolean {
  if (typeof navigator === 'undefined') return true;
  const nav: Navigator & { globalPrivacyControl?: boolean; msDoNotTrack?: string } = navigator;
  return privacyOptOut({
    doNotTrack: nav.doNotTrack ?? nav.msDoNotTrack,
    globalPrivacyControl: nav.globalPrivacyControl,
  });
}

const config = readAnalyticsConfig(import.meta.env);

/** The one instance the app uses. Does nothing on the server and without a token. */
export const analytics: Analytics = createAnalytics({
  token: config.token,
  host: config.host,
  // Dynamic on purpose: the SDK is its own chunk, fetched after hydration and only
  // when a token was built in. The server render never reaches this line.
  loadSdk: () =>
    // The server bundle drops this branch, so the Worker does not carry the SDK.
    import.meta.env.SSR
      ? Promise.reject(new Error('The SDK loads in the browser only.'))
      : import('posthog-js').then((module) => module.default),
  whenIdle: whenBrowserIdle,
  optedOut: browserOptedOut,
  trafficType: browserTrafficType,
  preconnect: addIngestPreconnect,
});

/**
 * Hints the browser to open the ingest connection early. This runs from JS, after the
 * opt-out check, because a hint in the server HTML would reach visitors who asked not
 * to be measured before any script could read their signal.
 */
export function addIngestPreconnect(host: string, doc: Document = document): void {
  const link = doc.createElement('link');
  link.rel = 'preconnect';
  link.href = host;
  link.crossOrigin = 'anonymous';
  doc.head.append(link);
}
