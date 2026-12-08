// Per-tour styling for the home page header, for tours whose cover is a flat
// brand graphic rather than a photo.
export interface HeroBranding {
  /** Logo shown in place of the text heading (the heading stays for screen readers) */
  logo: { src: string; width: number; height: number };
  /** The cover is already brand-colored, so skip the darkening layer */
  noOverlay?: boolean;
  /** Start Your Tour button in the secondary (accent) color instead of the primary */
  accentButton?: boolean;
  /** Keep the intro's first line on one line (slightly smaller text on phones) */
  introFirstLineNoWrap?: boolean;
}

const HERO_BRANDING: Record<string, HeroBranding> = {
  // PASEO: blue line-art cover with the white PASEO wordmark, yellow button
  'state-street': {
    logo: { src: '/hero-logos/paseo-wordmark.png', width: 300, height: 232 },
    noOverlay: true,
    accentButton: true,
    introFirstLineNoWrap: true,
  },
};

export function heroBrandingFor(orgSlug: string): HeroBranding | undefined {
  return HERO_BRANDING[orgSlug];
}
