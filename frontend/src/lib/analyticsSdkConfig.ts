import type { PostHogConfig } from 'posthog-js';

/** The choices that make this cookieless, with recordings and page context on. */
export function analyticsSdkConfig(host: string | undefined): Partial<PostHogConfig> {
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
