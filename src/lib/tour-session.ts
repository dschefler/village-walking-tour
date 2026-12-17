'use client';

/**
 * Keeps a walker's built tour for the rest of the visit (this browser tab), so
 * opening a stop's Full Details and coming back doesn't lose it.
 */
export interface SavedTour {
  routeIds: string[];
  selectedIds: string[];
  travelMode: 'walking' | 'driving';
  savedAt: number;
}

const MAX_AGE_MS = 8 * 60 * 60 * 1000;

export function saveTour(key: string, tour: Omit<SavedTour, 'savedAt'>) {
  try { sessionStorage.setItem(key, JSON.stringify({ ...tour, savedAt: Date.now() })); } catch { /* private mode */ }
}

export function loadTour(key: string): SavedTour | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const t = JSON.parse(raw) as SavedTour;
    if (!Array.isArray(t.routeIds) || Date.now() - t.savedAt > MAX_AGE_MS) return null;
    return t;
  } catch { return null; }
}

export function clearTour(key: string) {
  try { sessionStorage.removeItem(key); } catch { /* ignore */ }
}

/** Pages visited inside the app this visit (set by InAppNavTracker) */
const NAV_KEY = 'wt-nav-depth';
export function bumpNavDepth() {
  try { sessionStorage.setItem(NAV_KEY, String(Number(sessionStorage.getItem(NAV_KEY) || '0') + 1)); } catch { /* ignore */ }
}
export function hasInAppHistory(): boolean {
  try { return Number(sessionStorage.getItem(NAV_KEY) || '0') > 1; } catch { return false; }
}

let arrivalsGen = 0;
/** Bumped whenever a new tour starts, so live pages drop what they remember too */
export function arrivalsGeneration() { return arrivalsGen; }

/** A new tour starts fresh: forget which stops were already announced */
export function clearArrivals() {
  arrivalsGen++;
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const k = sessionStorage.key(i);
      if (k?.startsWith('wt-arrived:')) sessionStorage.removeItem(k);
    }
  } catch { /* ignore */ }
}
