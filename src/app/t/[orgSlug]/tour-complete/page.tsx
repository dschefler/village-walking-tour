import Link from 'next/link';
import { notFound } from 'next/navigation';
import { MessageSquare, Heart, Route, ExternalLink, PartyPopper } from 'lucide-react';
import { NavigationHeader } from '@/components/layout/NavigationHeader';
import { Footer } from '@/components/layout/Footer';
import { getT } from '@/lib/i18n/server';
import { donateUrl } from '@/lib/tenant-features';
import { tenantSeo, getSeoOrg } from '@/lib/seo';

export const metadata = { robots: { index: false } };

/** Where a finished tour lands: feedback, support, or another tour */
export default async function TourCompletePage({ params }: { params: { orgSlug: string } }) {
  const org = await getSeoOrg(params.orgSlug);
  if (!org) notFound();
  const { t } = await getT(params.orgSlug);
  const prefix = `/t/${params.orgSlug}`;
  const appName = org.app_name || org.name;
  const supporter = tenantSeo(params.orgSlug)?.publisher.name ?? org.name;
  const donate = donateUrl(params.orgSlug);

  const card = 'flex items-center gap-4 rounded-2xl border bg-white p-5 shadow-sm transition-colors hover:bg-gray-50 active:bg-gray-100';
  const icon = 'flex h-12 w-12 shrink-0 items-center justify-center rounded-full';

  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <NavigationHeader orgSlug={params.orgSlug} />

      <main className="flex-1 container mx-auto max-w-xl px-4 py-10">
        <div className="text-center mb-8">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
            <PartyPopper className="h-8 w-8 text-primary" />
          </div>
          <h1 className="text-3xl font-bold">{t('Tour Complete!')}</h1>
          <p className="mt-2 text-muted-foreground">{t('Thanks for exploring with {name}. What would you like to do next?', { name: appName })}</p>
        </div>

        <div className="space-y-4">
          <Link href={`${prefix}/contact`} className={card}>
            <span className={`${icon} bg-blue-50 text-blue-600`}><MessageSquare className="h-6 w-6" /></span>
            <span className="flex-1">
              <span className="block text-lg font-semibold">{t('Give us feedback')}</span>
              <span className="block text-sm text-muted-foreground">{t('Tell us what you enjoyed and what we can improve')}</span>
            </span>
          </Link>

          {donate && (
            <a href={donate} target="_blank" rel="noopener noreferrer" className={card}>
              <span className={`${icon} bg-rose-50 text-rose-600`}><Heart className="h-6 w-6" /></span>
              <span className="flex-1">
                <span className="block text-lg font-semibold">{t('Support {name}', { name: supporter })}</span>
                <span className="block text-sm text-muted-foreground">{t('Help keep the tour free for everyone')}</span>
              </span>
              <ExternalLink className="h-4 w-4 text-muted-foreground" />
            </a>
          )}

          <Link href={`${prefix}/historic-sites`} className={card}>
            <span className={`${icon} bg-emerald-50 text-emerald-600`}><Route className="h-6 w-6" /></span>
            <span className="flex-1">
              <span className="block text-lg font-semibold">{t('Take another tour')}</span>
              <span className="block text-sm text-muted-foreground">{t('Browse all the sites and pick your next stops')}</span>
            </span>
          </Link>
        </div>
      </main>

      <Footer />
    </div>
  );
}
