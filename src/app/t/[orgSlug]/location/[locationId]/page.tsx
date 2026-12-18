import { notFound } from 'next/navigation';
import Link from 'next/link';
import { MapPin, Route, Lightbulb } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { getStorageMediaUrl, siteAddressLabel } from '@/lib/utils';
import { getT } from '@/lib/i18n/server';
import { localized, localizeRow, SITE_TEXT_FIELDS, type Translations } from '@/lib/i18n';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { NavigationHeader } from '@/components/layout/NavigationHeader';
import { Footer } from '@/components/layout/Footer';
import { LocationHero } from '@/components/location/LocationHero';
import { LocationMap } from '@/components/location/LocationMap';
import { DirectionsButton } from '@/components/location/DirectionsButton';
import { WalkingTimeEstimate } from '@/components/location/WalkingTimeEstimate';
import { NearbyLocations } from '@/components/location/NearbyLocations';
import { ImageGallery } from '@/components/gallery/ImageGallery';
import { ListenToAudioButton } from '@/components/audio/ListenToAudioButton';
import { LocationArrivalTracker } from '@/components/location/LocationArrivalTracker';
import { SiteHoursCard } from '@/components/location/SiteHoursCard';
import { AddToTourButton } from '@/components/location/AddToTourButton';
import { WebsiteLink } from '@/components/location/WebsiteLink';
import { TrackLocationView } from '@/components/analytics/AnalyticsTracker';
import { siteCategoryKeys } from '@/lib/site-categories';
import type { Media, SiteHours } from '@/types';
import { funFactsEnabled } from '@/lib/tenant-features';
import { RichText, plainText } from '@/lib/rich-text';
import { tenantSeo, tenantPath, tenantSiteUrl, getSeoOrg } from '@/lib/seo';

interface LocationWithMedia {
  id: string;
  tour_id: string;
  name: string;
  description: string | null;
  latitude: number;
  longitude: number;
  audio_url: string | null;
  display_order: number;
  address: string | null;
  address_formatted: string | null;
  is_published: boolean;
  slug: string | null;
  hours: SiteHours | null;
  is_area?: boolean;
  area_radius_m?: number;
  start_point?: string | null;
  website_url?: string | null;
  category?: string | null;
  categories?: string[] | null;
  translations?: Translations;
  created_at: string;
  updated_at: string;
  tour_name?: string;
  tour_slug?: string;
  tour_translations?: Translations;
  media: (Media & { is_primary: boolean; display_order: number })[];
}

async function getLocation(locationId: string, orgSlug: string): Promise<LocationWithMedia | null> {
  const supabase = createClient();

  // Resolve org
  const { data: org } = await supabase
    .from('organizations')
    .select('id')
    .eq('slug', orgSlug)
    .single();

  if (!org) return null;

  const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(locationId);

  let query = supabase
    .from('sites')
    .select(`
      *,
      tour:tours(id, name, slug, is_published, translations),
      site_media(
        display_order,
        is_primary,
        media:media_id(*)
      )
    `)
    .eq('organization_id', org.id)
    .eq('is_published', true);

  if (isUUID) {
    query = query.eq('id', locationId);
  } else {
    query = query.eq('slug', locationId);
  }

  const { data: site, error } = await query.single();

  if (error || !site) return null;

  return {
    ...site,
    tour_name: site.tour?.name,
    tour_translations: site.tour?.translations,
    tour_slug: site.tour?.slug,
    media: site.site_media
      ?.map((sm: { media: Media; is_primary: boolean; display_order: number }) => ({
        ...sm.media,
        is_primary: sm.is_primary,
        display_order: sm.display_order,
      }))
      .sort((a: { is_primary: boolean; display_order: number }, b: { is_primary: boolean; display_order: number }) =>
        b.is_primary ? 1 : a.display_order - b.display_order
      ) || [],
  } as LocationWithMedia;
}

async function getFunFacts(siteId: string) {
  const supabase = createClient();
  const { data } = await supabase
    .from('fun_facts')
    .select('id, fact_text, display_order, translations')
    .eq('site_id', siteId)
    .order('display_order');
  return data || [];
}

export async function generateMetadata({
  params,
}: {
  params: { orgSlug: string; locationId: string };
}) {
  const location = await getLocation(params.locationId, params.orgSlug);
  if (!location) return { title: 'Location Not Found' };

  // Tab title carries the app's name (e.g. PASEO), falling back to the tour's
  const org = await getSeoOrg(params.orgSlug);
  const appName = org?.app_name || location.tour_name || org?.name || 'Walking Tour';
  const seo = tenantSeo(params.orgSlug);

  const slug = location.slug || location.id;
  const desc = (plainText(location.description) || `Visit ${location.name} on a self-guided walking tour.`)
    .replace(/\s+/g, ' ')
    .slice(0, 200);

  // Use the site's own primary photo as the share/OG image
  const primary = location.media?.find((m) => m.is_primary) || location.media?.[0];
  const path = primary?.storage_path;
  const ogImage = path ? getStorageMediaUrl(path) : undefined;

  return {
    title: { absolute: seo ? seo.locationTitle(location.name, appName) : `${location.name} — ${appName}` },
    description: desc,
    alternates: { canonical: tenantPath(params.orgSlug, `/location/${slug}`, org?.custom_domain) },
    openGraph: {
      type: 'article',
      title: location.name,
      description: desc,
      images: ogImage ? [ogImage] : undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title: location.name,
      description: desc,
      images: ogImage ? [ogImage] : undefined,
    },
  };
}

export default async function TenantLocationPage({
  params,
}: {
  params: { orgSlug: string; locationId: string };
}) {
  const original = await getLocation(params.locationId, params.orgSlug);

  if (!original) {
    notFound();
  }

  const { locale, t } = await getT(params.orgSlug);
  const location = localizeRow(original, [...SITE_TEXT_FIELDS], locale);
  const tourName = localized({ name: location.tour_name, translations: location.tour_translations }, 'name', locale);
  const primaryImage = location.media?.find((m) => m.is_primary) || location.media?.[0];
  // Every photo is in the gallery, the cover too, so the whole (uncropped) picture can be opened
  const images = location.media?.filter((m) => m.file_type === 'image') || [];
  const funFacts = (await getFunFacts(location.id)).map((f) => ({ ...f, fact_text: localized(f, 'fact_text', locale) ?? f.fact_text }));

  // Structured data so search engines know each stop is a Santa Barbara attraction
  const seo = tenantSeo(params.orgSlug);
  const seoOrg = seo ? await getSeoOrg(params.orgSlug) : null;
  const jsonLd = seo && original.latitude && original.longitude ? {
    '@context': 'https://schema.org',
    '@type': 'TouristAttraction',
    name: original.name,
    description: (plainText(original.description) || '').replace(/\s+/g, ' ').slice(0, 500) || undefined,
    url: tenantSiteUrl(params.orgSlug, seoOrg?.custom_domain) + tenantPath(params.orgSlug, `/location/${original.slug || original.id}`, seoOrg?.custom_domain),
    image: primaryImage?.storage_path ? getStorageMediaUrl(primaryImage.storage_path) : undefined,
    geo: { '@type': 'GeoCoordinates', latitude: original.latitude, longitude: original.longitude },
    address: { '@type': 'PostalAddress', ...(original.address ? { streetAddress: original.address } : {}), addressLocality: seo.place.name, addressRegion: seo.place.region, addressCountry: seo.place.country },
    containedInPlace: { '@type': 'City', name: seo.place.name },
    ...(original.website_url ? { sameAs: original.website_url } : {}),
  } : null;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />}
      <NavigationHeader orgSlug={params.orgSlug} />
      <TrackLocationView siteId={location.id} categories={siteCategoryKeys(location)} />

      <LocationHero
        name={location.name}
        primaryImage={primaryImage}
        address={siteAddressLabel(location, false, t)}
        isArea={location.is_area}
        category={location.category}
        categories={location.categories}
        backHref={`/t/${params.orgSlug}/historic-sites`}
      />

      <main className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-8 min-w-0">
            <Card>
              <CardContent className="py-4">
                <WalkingTimeEstimate
                  latitude={location.latitude}
                  longitude={location.longitude}
                />
              </CardContent>
            </Card>

            {location.description && (
              <Card>
                <CardHeader>
                  <CardTitle>{t('About this Location')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="prose prose-sm max-w-none">
                    <p className="whitespace-pre-wrap"><RichText text={location.description} /></p>
                  </div>
                  {location.website_url && (
                    <div className="mt-4">
                      <WebsiteLink url={location.website_url} t={t} />
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {!location.description && location.website_url && (
              <WebsiteLink url={location.website_url} t={t} />
            )}

            {funFacts.length > 0 && funFactsEnabled(params.orgSlug) && (
              <Card className="border-amber-200 bg-amber-50/50 dark:border-amber-900/40 dark:bg-amber-900/10">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
                    <Lightbulb className="w-5 h-5" />
                    {t('Did You Know?')}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {funFacts.map((fact, i) => (
                    <p key={fact.id} className="text-sm leading-relaxed text-foreground">
                      {funFacts.length > 1 && (
                        <span className="font-semibold text-amber-600 dark:text-amber-400 mr-1">{i + 1}.</span>
                      )}
                      {fact.fact_text}
                    </p>
                  ))}
                </CardContent>
              </Card>
            )}

            {images.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>{t('Photos')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <ImageGallery images={images} />
                </CardContent>
              </Card>
            )}
          </div>

          <div className="space-y-6 min-w-0">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MapPin className="w-5 h-5" />
                  {t('Location')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <LocationMap
                  latitude={location.latitude}
                  longitude={location.longitude}
                  name={location.name}
                  primaryImage={primaryImage}
                  isArea={location.is_area}
                  areaRadiusM={location.area_radius_m}
                  siteId={location.id}
                />
              </CardContent>
            </Card>

            {siteAddressLabel(location, false, t) && (
              <Card>
                <CardContent className="py-4">
                  <div className="flex items-start gap-3">
                    <MapPin className="w-5 h-5 text-muted-foreground mt-0.5" />
                    <div>
                      <p className="font-medium">{location.is_area ? t('Where to start') : t('Address')}</p>
                      <p className="text-sm text-muted-foreground">
                        {location.is_area
                          ? location.start_point?.trim() || location.address_formatted || location.address
                          : location.address_formatted || location.address}
                      </p>
                      {location.is_area && (
                        <p className="text-sm text-muted-foreground mt-1">
                          {t('This stop is a neighborhood. Start at this spot and explore the surrounding blocks.')}
                        </p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Hours */}
            {location.hours && <SiteHoursCard hours={location.hours} />}

            <AddToTourButton siteId={location.id} />

            <ListenToAudioButton
              audioUrl={location.audio_url}
              siteId={location.id}
              siteName={location.name}
            />

            <DirectionsButton
              latitude={location.latitude}
              longitude={location.longitude}
              name={location.name}
              backHref={`/t/${params.orgSlug}/historic-sites`}
            />

            {location.tour_slug && tourName && (
              <Card>
                <CardContent className="py-4">
                  <div className="flex items-start gap-3">
                    <Route className="w-5 h-5 text-primary mt-0.5" />
                    <div className="flex-1">
                      <p className="font-medium">{t('Part of Tour')}</p>
                      <Link
                        href={`/t/${params.orgSlug}/tour/${location.tour_slug}`}
                        className="text-sm text-primary hover:underline"
                      >
                        {tourName}
                      </Link>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>

        <div className="mt-12">
          <NearbyLocations
            currentLocationId={location.id}
            currentLatitude={location.latitude}
            currentLongitude={location.longitude}
          />
        </div>
      </main>

      <Footer />

      <LocationArrivalTracker
        locationId={location.id}
        locationName={location.name}
        latitude={location.latitude}
        longitude={location.longitude}
        isArea={location.is_area}
        areaRadiusM={location.area_radius_m}
      />
    </div>
  );
}
