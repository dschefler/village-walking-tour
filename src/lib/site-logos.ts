/**
 * Stops that show their own logo on the map instead of a category icon,
 * keyed by site id. Files live in public/area-logos; use a square image with
 * a white background (about 192 px) so it reads at pin size.
 */
const SITE_LOGOS: Record<string, { src: string; alt: string }> = {
  // Santa Barbara ARTS District, the arch-and-star mark from its logo
  '772b4346-a2b0-4a77-aa81-ee176791bce8': { src: '/area-logos/arts-district-mark.png', alt: 'ARTS District' },
};

export function getSiteLogo(siteId: string): { src: string; alt: string } | null {
  return SITE_LOGOS[siteId] ?? null;
}
