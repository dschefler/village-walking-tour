import { PASEO_TERMS } from './paseo';
import type { TourTerms } from './types';

export type { TourTerms, TermsBlock } from './types';

// Tours that require visitors to accept their own Terms before using the app
const TOUR_TERMS: Record<string, TourTerms> = {
  'state-street': PASEO_TERMS,
};

export function termsFor(orgSlug: string | null | undefined): TourTerms | undefined {
  return orgSlug ? TOUR_TERMS[orgSlug] : undefined;
}

/** localStorage key holding the Terms version this browser accepted */
export const termsStorageKey = (orgSlug: string) => `wt-terms-accepted:${orgSlug}`;

/** Inline script: mark <html> before first paint if this browser already accepted the current Terms */
export function termsInitScript(orgSlug: string): string | null {
  const terms = termsFor(orgSlug);
  if (!terms) return null;
  const key = JSON.stringify(termsStorageKey(orgSlug));
  const ver = JSON.stringify(terms.version);
  return `try{if(localStorage.getItem(${key})===${ver})document.documentElement.setAttribute('data-terms-ok','')}catch(e){}`;
}
