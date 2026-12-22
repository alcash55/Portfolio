/**
 * Who is behind a visit, stamped on every event as `traffic_type` so the dashboard
 * can split the owner and AI agents from real visitors.
 */
export type TrafficType = 'owner' | 'ai' | 'visitor';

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
function readOwnerMark(): boolean {
  try {
    const flag = new URLSearchParams(window.location.search).get('owner');
    if (flag === '1') localStorage.setItem(OWNER_KEY, '1');
    if (flag === '0') localStorage.removeItem(OWNER_KEY);
    return localStorage.getItem(OWNER_KEY) === '1';
  } catch {
    // Storage can be blocked. The visit is then judged on its other signals.
    return false;
  }
}

export function browserTrafficType(): TrafficType {
  return classifyTraffic({
    owner: readOwnerMark(),
    webdriver: navigator.webdriver,
    userAgent: navigator.userAgent,
  });
}
