import type { PostHogConfig } from 'posthog-js';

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

/** The SDK calls this module makes. The real `posthog` object satisfies it. */
export interface SdkClient {
  init(token: string, config: Partial<PostHogConfig>): unknown;
  capture(event: string, properties?: Record<string, unknown>): unknown;
  /** Attaches properties to every later event. */
  register(properties: Record<string, unknown>): unknown;
}

/**
 * Who is behind a visit, stamped on every event as `traffic_type` so the dashboard
 * can split the owner and AI agents from real visitors.
 */
export type TrafficType = 'owner' | 'ai' | 'visitor';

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

type Queued = { event: string; properties: Record<string, unknown> | undefined };

type LoadState = 'idle' | 'scheduled' | 'ready' | 'failed';

/** The choices that make this cookieless, with recordings and page context on. */
function sdkConfig(host: string | undefined): Partial<PostHogConfig> {
  return {
    api_host: host,
    // Pins the defaults PostHog shipped on that date, so a minor version bump
    // cannot change what is measured.
    defaults: '2026-08-30',
    // Nothing is written to cookies or localStorage, so no consent banner is needed.
    // The price: every full page load is a new anonymous visitor and a new session.
    persistence: 'memory',
    // Anonymous events, not person profiles. Nobody is ever identified here.
    person_profiles: 'identified_only',
    // Clicks are not auto-captured. The three named events and the pageview stay the vocabulary,
    // and the extras below add context around them: when a page was left, where the
    // clicks landed, what threw, and how fast the page loaded.
    autocapture: false,
    rageclick: true,
    capture_dead_clicks: true,
    capture_heatmaps: true,
    capture_exceptions: true,
    capture_performance: { web_vitals: true },
    // Pageviews come from the router, once per route change. See AnalyticsTracker.
    capture_pageview: false,
    capture_pageleave: true,
    // Recordings need "Record user sessions" switched on in the PostHog project settings.
    // Memory persistence means each full page load starts a new recording.
    disable_session_recording: false,
    // A contact message must not leave the browser: form fields are masked, and request
    // bodies and headers stay off whatever the project settings ask for. Text the page
    // shows back to the visitor needs the `ph-no-capture` class.
    session_recording: { maskAllInputs: true, recordBody: false, recordHeaders: false },
    disable_surveys: true,
    disable_product_tours: true,
    disable_conversations: true,
    // Let events from automated browsers and named crawlers through. The SDK would drop
    // them, which hides exactly the AI traffic `traffic_type` exists to label.
    opt_out_useragent_filter: true,
    // Feature flags are not used, so skip the /flags request. `advanced_disable_flags`
    // would also skip the project settings, and the recorder never starts without them.
    advanced_disable_feature_flags: true,
  };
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
    deps
      .loadSdk()
      .then((sdk) => {
        sdk.init(token, sdkConfig(deps.host));
        sdk.register({ traffic_type: deps.trafficType?.() ?? 'visitor' });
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

  function enqueueOrSend(event: string, properties: Record<string, unknown> | undefined) {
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
      enqueueOrSend(event, args[0]);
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

/** Reads the two public build-time values. A blank token counts as no token. */
export function readAnalyticsConfig(env: Record<string, unknown>): {
  token: string | undefined;
  host: string;
} {
  const rawToken = env.VITE_POSTHOG_PROJECT_TOKEN;
  const token =
    typeof rawToken === 'string' && rawToken.trim() !== '' ? rawToken.trim() : undefined;
  const rawHost = env.VITE_POSTHOG_HOST;
  const host =
    typeof rawHost === 'string' && rawHost.trim() !== ''
      ? rawHost.trim().replace(/\/+$/, '')
      : DEFAULT_HOST;
  return { token, host };
}

/** `requestIdleCallback` where it exists, and a short timer on Safari. */
function whenBrowserIdle(run: () => void): void {
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(run, { timeout: 4000 });
  } else {
    setTimeout(run, 2000);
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

const OWNER_KEY = 'portfolio-owner';

/** Names AI agents put in the user agent, plus the flags browser automation leaves behind. */
const AI_AGENT_PATTERN =
  /GPTBot|ChatGPT|OAI-SearchBot|ClaudeBot|Claude-User|Claude-SearchBot|anthropic|PerplexityBot|Perplexity-User|Google-Extended|Gemini|Bytespider|CCBot|Amazonbot|Applebot-Extended|cohere|MistralAI|HeadlessChrome|PhantomJS/i;

/**
 * Decides who is behind a visit. Owner wins, so a headless browser Alex drives
 * himself still counts as him. Browser automation (Playwright, Selenium, headless
 * Chrome) and AI agents that name themselves count as `ai`. An agent that drives
 * a normal browser and says nothing looks like a visitor, and no check here can
 * catch it.
 */
export function classifyTraffic(signals: {
  owner: boolean;
  webdriver?: boolean;
  userAgent?: string;
}): TrafficType {
  if (signals.owner) return 'owner';
  if (signals.webdriver === true || AI_AGENT_PATTERN.test(signals.userAgent ?? '')) return 'ai';
  return 'visitor';
}

/**
 * Open the site once with `?owner=1` to mark this browser as Alex's, and `?owner=0`
 * to clear it. The mark is a label in this browser's own storage, not a credential:
 * anyone who sets it only relabels their own traffic. Visitors never get anything
 * written, because only these two explicit URLs write.
 */
function browserTrafficType(): TrafficType {
  let owner = false;
  try {
    const flag = new URLSearchParams(window.location.search).get('owner');
    if (flag === '1') localStorage.setItem(OWNER_KEY, '1');
    if (flag === '0') localStorage.removeItem(OWNER_KEY);
    owner = localStorage.getItem(OWNER_KEY) === '1';
  } catch {
    // Storage can be blocked. The visit is then judged on its other signals.
  }
  return classifyTraffic({
    owner,
    webdriver: navigator.webdriver,
    userAgent: navigator.userAgent,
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
