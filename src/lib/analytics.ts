'use client';

// Anonymous visitor analytics. A random id in the visitor's browser tells new
// visitors from returning ones; nothing personal is collected. Events go to
// /api/track, which adds the approximate location and stores them.

let currentOrg: string | null = null;

const VISITOR_KEY = 'wt-visitor-id';
const SESSION_KEY = 'wt-session';
const SESSION_IDLE_MS = 30 * 60 * 1000; // a new visit starts after 30 minutes away

function randomId(): string {
  try { return crypto.randomUUID(); } catch { return Math.random().toString(36).slice(2) + Date.now().toString(36); }
}

export function visitorId(): string {
  try {
    let id = localStorage.getItem(VISITOR_KEY);
    if (!id) { id = randomId(); localStorage.setItem(VISITOR_KEY, id); }
    return id;
  } catch { return 'anon'; }
}

function sessionId(): string {
  const now = Date.now();
  try {
    const saved = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null') as { id: string; at: number } | null;
    const id = saved && now - saved.at < SESSION_IDLE_MS ? saved.id : randomId();
    localStorage.setItem(SESSION_KEY, JSON.stringify({ id, at: now }));
    return id;
  } catch { return 'anon'; }
}

/** Set by the tour layout so events know which tour they belong to */
export function setAnalyticsOrg(orgSlug: string | null) {
  currentOrg = orgSlug;
}

export type AnalyticsEvent =
  | 'page_view'
  | 'location_view'
  | 'category_view'
  | 'stop_added'
  | 'tour_created'
  | 'outbound_click'
  | 'language_switch';

export function track(event: AnalyticsEvent, data: { site_id?: string | null; [key: string]: unknown } = {}) {
  if (typeof window === 'undefined' || !currentOrg) return;
  if (navigator.webdriver) return; // automated browsers / crawlers
  const { site_id, ...props } = data;
  const body = JSON.stringify({
    org: currentOrg,
    visitor_id: visitorId(),
    session_id: sessionId(),
    event,
    site_id: site_id ?? null,
    props,
    locale: document.documentElement.lang || 'en',
    path: window.location.pathname + window.location.search,
  });
  try {
    // sendBeacon survives the page being closed or navigated away from (outbound clicks)
    if (navigator.sendBeacon?.(new URL('/api/track', window.location.origin), new Blob([body], { type: 'application/json' }))) return;
  } catch { /* fall through */ }
  fetch('/api/track', { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true }).catch(() => {});
}
