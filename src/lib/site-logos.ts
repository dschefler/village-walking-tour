/**
 * Stops that show their own logo on the map instead of a category icon,
 * keyed by site id. Files live in public/area-logos; use a square image with
 * a white background (about 192 px) so it reads at pin size.
 */
const SITE_LOGOS: Record<string, { src: string; alt: string }> = {
  // Santa Barbara ARTS District, the arch-and-star mark from its logo
  '772b4346-a2b0-4a77-aa81-ee176791bce8': { src: '/area-logos/arts-district-mark.png', alt: 'ARTS District' },
  // Presidio Neighborhood, the color-square grid
  '1da0313f-071c-4a6d-9985-c07f17161fc8': { src: '/area-logos/presidio-mark.png', alt: 'Presidio Neighborhood' },
  // Old Town Santa Barbara, crown-and-scroll logo
  '433cbf0c-60b5-4859-9395-5068e71a69a5': { src: '/area-logos/old-town-mark.png', alt: 'Old Town' },
  // Haley Corridor, the teal H from its logo (haley-corridor-hc-mark.png is an HC alternative)
  '14fc2ecb-c844-4958-8d5c-88944f1bf7ee': { src: '/area-logos/haley-corridor-mark.png', alt: 'Haley Corridor' },
  // The Funk Zone wordmark
  'ee7f7fde-82c9-45c9-974a-34266f67a27e': { src: '/area-logos/funk-zone-mark.png', alt: 'The Funk Zone' },
};

export function getSiteLogo(siteId: string): { src: string; alt: string } | null {
  return SITE_LOGOS[siteId] ?? null;
}
