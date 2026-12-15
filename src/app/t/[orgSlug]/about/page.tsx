import Image from 'next/image';
import { createClient } from '@/lib/supabase/server';
import { NavigationHeader } from '@/components/layout/NavigationHeader';
import { Footer } from '@/components/layout/Footer';
import { AboutGallery } from '@/components/about/AboutGallery';
import type { AboutGalleryLayout, AboutPhoto } from '@/types';
import { getT } from '@/lib/i18n/server';
import { localized, type Translations } from '@/lib/i18n';
import { tenantPageMetadata } from '@/lib/seo';
import { stampsEnabled } from '@/lib/tenant-features';

export async function generateMetadata({ params }: { params: { orgSlug: string } }) {
  return (await tenantPageMetadata(params.orgSlug, 'about')) ?? {};
}

async function getOrg(slug: string) {
  const supabase = createClient();
  const { data } = await supabase
    .from('organizations')
    .select('name, logo_url, app_name, app_description, contact_address, about_gallery, about_gallery_title, about_gallery_layout, translations')
    .eq('slug', slug)
    .eq('is_active', true)
    .single();
  return data;
}

export default async function TenantAboutPage({
  params,
}: {
  params: { orgSlug: string };
}) {
  const org = await getOrg(params.orgSlug) as ({ translations?: Translations } & Record<string, any>) | null;
  const { locale, t } = await getT(params.orgSlug);
  const displayName = org?.app_name || org?.name || t('Walking Tour');
  const description = localized(org, 'app_description', locale);
  const photos = ((org?.about_gallery as AboutPhoto[] | null) ?? []).slice(0, 12).map((p, i) => ({
    ...p,
    caption: (locale !== 'en' && org?.translations?.[locale]?.[`about_caption_${i}`]) || p.caption,
  }));

  return (
    <div className="min-h-screen flex flex-col">
      <NavigationHeader orgSlug={params.orgSlug} />

      <header className="bg-gradient-to-br from-primary to-primary/80 text-primary-foreground py-12">
        <div className="container mx-auto px-4 text-center">
          <h1 className="text-3xl md:text-4xl font-bold mb-2">{t('About')}</h1>
          <p className="text-lg opacity-90">{displayName}</p>
        </div>
      </header>

      <main className="flex-1">
        <section className="container mx-auto px-4 pt-10 pb-6 max-w-3xl text-center">
          {org?.logo_url && (
            <div className="flex justify-center mb-6">
              {/* Shown whole: a circle crop flattened the edges of logos that fill their square */}
              <div className="relative w-36 h-36 md:w-44 md:h-44">
                <Image
                  src={org.logo_url}
                  alt={displayName}
                  fill
                  className="object-contain"
                  sizes="176px"
                  priority
                />
              </div>
            </div>
          )}
          <p className="text-lg md:text-xl leading-relaxed text-foreground max-w-2xl mx-auto">
            {description || t('Welcome to {name} — explore the history, culture, and landmarks that make this destination unique.', { name: displayName })}
          </p>
        </section>

        <div className="container mx-auto px-4 py-8 max-w-3xl space-y-6 text-foreground">
          <p className="leading-relaxed">
            {t('This walking tour app brings local history to life. Browse historic sites, build a custom route, and explore at your own pace — whether you\'re a first-time visitor or a longtime local.')}
          </p>
          <p className="leading-relaxed">
            {t('Each stop on the tour includes photos, descriptions, and audio guides to help you connect with the stories and people behind the places you visit.')}
          </p>
          <p className="leading-relaxed">
            {stampsEnabled(params.orgSlug)
              ? t('Use the app to create a personalized tour from any combination of sites, choose walking or driving directions, and let GPS guide you from stop to stop. Earn stamps as you visit each location, and unlock fun facts along the way.')
              : t('Use the app to create a personalized tour from any combination of sites, choose walking or driving directions, and let GPS guide you from stop to stop, with audio and photos at each location.')}
          </p>
          {org?.contact_address && (
            <p className="leading-relaxed text-muted-foreground">
              {org.contact_address}
            </p>
          )}
        </div>

        <AboutGallery
          photos={photos}
          title={localized(org, 'about_gallery_title', locale)}
          layout={(org?.about_gallery_layout as AboutGalleryLayout | null) ?? 'original'}
        />
      </main>

      <Footer />
    </div>
  );
}
