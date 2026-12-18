/**
 * Features a tour can switch off. Everything is on unless listed here.
 */
const STAMPS_OFF = new Set(['state-street']);

/** Digital stamp card: stamp per stop, "stamp earned" animation, stamps on Tour Complete */
export function stampsEnabled(orgSlug?: string | null): boolean {
  return !orgSlug || !STAMPS_OFF.has(orgSlug);
}

/** Tours whose logo already spells out the name, so the menu bar shows the logo alone */
const LOGO_HAS_NAME = new Set(['state-street']);

export function showsNameBesideLogo(orgSlug?: string | null): boolean {
  return !orgSlug || !LOGO_HAS_NAME.has(orgSlug);
}

/** Tours whose "Support Us" goes to their own donation page instead of the in-app one */
const DONATE_URLS: Record<string, string> = {
  'state-street': 'https://friendsofstatestreet.org/donate/',
};

export function donateUrl(orgSlug?: string | null): string | undefined {
  return orgSlug ? DONATE_URLS[orgSlug] : undefined;
}

/** Tours with no "Did You Know?" fun facts yet: don't mention them */
const FUN_FACTS_OFF = new Set(['state-street']);

export function funFactsEnabled(orgSlug?: string | null): boolean {
  return !orgSlug || !FUN_FACTS_OFF.has(orgSlug);
}

/** Tours that finish on the Tour Complete page (feedback / support / another tour) */
const COMPLETION_PAGE = new Set(['state-street']);

export function hasCompletionPage(orgSlug?: string | null): boolean {
  return !!orgSlug && COMPLETION_PAGE.has(orgSlug);
}

/** Intro under the Curated Tours heading, for tours that word it their own way */
const CURATED_INTRO: Record<string, string> = {
  'state-street': 'Explore themed tours curated around local architecture, culture or history, charming plazas, and family activities. Locations are pre-selected — customize your route before you go!',
};

export function curatedToursIntro(orgSlug?: string | null): string | undefined {
  return orgSlug ? CURATED_INTRO[orgSlug] : undefined;
}
