import { cache } from 'react';
import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import { domainForTenant } from '@/lib/tenant-domains';

/**
 * Search-engine copy for tours that have it. The home page title, description
 * and keywords live in Settings (seo_title / seo_description / seo_keywords);
 * this covers the other pages, location titles and structured data.
 */
interface TenantSeo {
  /** Appended to location titles: "<Stop>, Santa Barbara | PASEO Walking Tour" */
  locationTitle: (name: string, appName: string) => string;
  /** Visually hidden home-page heading for search engines (English) */
  homeHeading: string;
  /** Name of the tour in structured data */
  tripName: string;
  /** Alternate names search engines may show for the site */
  alternateNames: string[];
  /** Publisher of the app */
  publisher: { name: string; url: string };
  /** City the tour covers, for structured data */
  place: { name: string; region: string; country: string };
  pages: Partial<Record<SeoPage, { title: string; description: string }>>;
}

export type SeoPage = 'historic-sites' | 'create-your-tour' | 'start' | 'curated-tours' | 'about' | 'how-to-use' | 'contact';

const TENANT_SEO: Record<string, TenantSeo> = {
  'state-street': {
    locationTitle: (name, app) => `${name}, Santa Barbara | ${app} Walking Tour`,
    homeHeading: 'PASEO: Explore State Street with a free self-guided Santa Barbara walking tour',
    tripName: 'PASEO: Self-Guided State Street Walking Tour of Santa Barbara',
    alternateNames: ['Explore State Street', 'PASEO State Street Walking Tour', 'PASEO Santa Barbara'],
    publisher: { name: 'Friends of State Street', url: 'https://friendsofstatestreet.org' },
    place: { name: 'Santa Barbara', region: 'CA', country: 'US' },
    pages: {
      'historic-sites': {
        title: 'All Sites & Map: State Street, Santa Barbara',
        description: 'Browse every PASEO stop on the map: historic buildings, public art, galleries, plazas, coffee, family fun and parking along State Street in downtown Santa Barbara.',
      },
      'create-your-tour': {
        title: 'Create Your Own Santa Barbara Walking Tour',
        description: 'Pick the State Street stops you want to see and PASEO builds your walking route, with directions and audio narration, free in your phone’s browser.',
      },
      start: {
        title: 'Start Your State Street Walking Tour',
        description: 'Choose what you want to see and start exploring State Street and downtown Santa Barbara with PASEO, a free self-guided walking tour.',
      },
      'curated-tours': {
        title: 'Curated Walking Tours of State Street, Santa Barbara',
        description: 'Ready-made self-guided walking tours of State Street and downtown Santa Barbara, with maps, directions and audio narration.',
      },
      about: {
        title: 'About the App from Friends of State Street',
        description: 'PASEO is a free walking tour app from Friends of State Street, made to help visitors and locals explore State Street, the heart of Santa Barbara.',
      },
      'how-to-use': {
        title: 'How to Use the State Street Walking Tour App',
        description: 'Use PASEO right in your phone’s browser or add it to your home screen. Maps, GPS directions and audio narration for your State Street walking tour.',
      },
      contact: {
        title: 'Contact Friends of State Street',
        description: 'Questions or ideas about PASEO, the State Street walking tour app for Santa Barbara? Get in touch with Friends of State Street.',
      },
    },
  },
};

export function tenantSeo(orgSlug: string): TenantSeo | undefined {
  return TENANT_SEO[orgSlug];
}

export const getSeoOrg = cache(async (orgSlug: string) => {
  const { data } = await createClient()
    .from('organizations')
    .select('name, app_name, custom_domain, logo_url, seo_title, seo_description, app_description')
    .eq('slug', orgSlug)
    .single();
  return data;
});

/** The tour's public address: its own domain, or the /t/<slug> path on the platform */
export function tenantSiteUrl(orgSlug: string, customDomain?: string | null): string {
  const domain = customDomain || domainForTenant(orgSlug);
  return domain ? `https://${domain}` : `https://walkingtourbuilder.com/t/${orgSlug}`;
}

/** Path of a tour page as visitors see it ("/historic-sites" on its own domain) */
export function tenantPath(orgSlug: string, path: string, customDomain?: string | null): string {
  const own = customDomain || domainForTenant(orgSlug);
  return own ? (path || '/') : `/t/${orgSlug}${path}`;
}

/** Title, description and canonical for one of a tour's pages; null when the tour has no SEO copy */
export async function tenantPageMetadata(orgSlug: string, page: SeoPage): Promise<Metadata | null> {
  const copy = tenantSeo(orgSlug)?.pages[page];
  if (!copy) return null;
  const org = await getSeoOrg(orgSlug);
  const appName = org?.app_name || org?.name || '';
  const title = `${copy.title} | ${appName}`;
  return {
    title: { absolute: title },
    description: copy.description,
    alternates: { canonical: tenantPath(orgSlug, `/${page}`, org?.custom_domain) },
    openGraph: { title, description: copy.description },
    twitter: { title, description: copy.description },
  };
}

/** JSON-LD for the home page: the site, the app, the publisher and the tour */
export function homeJsonLd(orgSlug: string, org: { app_name?: string | null; name: string; custom_domain?: string | null; logo_url?: string | null; seo_description?: string | null }) {
  const seo = tenantSeo(orgSlug);
  if (!seo) return null;
  const url = tenantSiteUrl(orgSlug, org.custom_domain) + '/';
  const name = org.app_name || org.name;
  const publisher = { '@type': 'Organization', '@id': `${url}#publisher`, name: seo.publisher.name, url: seo.publisher.url };
  const city = { '@type': 'City', name: seo.place.name, address: { '@type': 'PostalAddress', addressLocality: seo.place.name, addressRegion: seo.place.region, addressCountry: seo.place.country } };
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', '@id': `${url}#website`, url, name, alternateName: seo.alternateNames, inLanguage: ['en', 'es'], publisher: { '@id': `${url}#publisher` } },
      publisher,
      {
        '@type': 'WebApplication',
        name,
        url,
        applicationCategory: 'TravelApplication',
        operatingSystem: 'iOS, Android, Web',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        image: org.logo_url || undefined,
        publisher: { '@id': `${url}#publisher` },
      },
      {
        '@type': 'TouristTrip',
        name: seo.tripName,
        description: org.seo_description || undefined,
        url,
        touristType: ['Sightseeing', 'History', 'Art', 'Food and drink', 'Families'],
        provider: { '@id': `${url}#publisher` },
        isAccessibleForFree: true,
        spatialCoverage: city,
      },
    ],
  };
}
