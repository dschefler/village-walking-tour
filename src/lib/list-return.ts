'use client';

import { useEffect } from 'react';

// Remembers which location a visitor opened from the locations list, so coming back
// (browser back or "Back to Locations") lands on that card instead of the top of a
// 100-item list, with the same category filter / search still applied.

const KEY = 'locations-list-return';

interface ListReturn { path: string; siteId: string; scrollY: number }

function read(): ListReturn | null {
  try { return JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch { return null; }
}

/** The list URL (with its filters) the visitor last opened a location from, if it matches `listPath`. */
export function lastListUrl(listPath: string): string | null {
  const saved = read();
  return saved && saved.path.split('?')[0] === listPath ? saved.path : null;
}

/**
 * On the locations list: remember the card a visitor taps into, and once the list
 * has loaded (`ready`), scroll back to the card they last opened.
 */
export function useListReturn(ready: boolean) {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.('a[href*="/location/"]');
      if (!link) return;
      const card = link.closest('[data-site-id]');
      const siteId = card?.getAttribute('data-site-id') ?? '';
      try {
        sessionStorage.setItem(KEY, JSON.stringify({
          path: window.location.pathname + window.location.search,
          siteId,
          scrollY: window.scrollY,
        }));
      } catch { /* storage unavailable: nothing to restore */ }
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const saved = read();
    if (!saved || saved.path.split('?')[0] !== window.location.pathname) return;
    try { sessionStorage.removeItem(KEY); } catch { /* ignore */ }
    // Wait for the list to paint before scrolling
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const card = saved.siteId
        ? document.querySelector(`[data-site-id="${CSS.escape(saved.siteId)}"]`)
        : null;
      if (card) card.scrollIntoView({ block: 'center' });
      else window.scrollTo(0, saved.scrollY);
    }));
  }, [ready]);
}
