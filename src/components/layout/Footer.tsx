'use client';

import Link from 'next/link';
import { MapPin, HelpCircle, Mail, Heart, Info, Route, Bookmark, FileText } from 'lucide-react';
import { termsFor } from '@/lib/terms';
import { donateUrl } from '@/lib/tenant-features';
import { ShareAppButton } from '@/components/ShareAppButton';
import { useTenantOptional } from '@/lib/context/tenant-context';
import { useLocale } from '@/lib/i18n/client';
import { useOrgSites } from '@/hooks/use-org-sites';

export function Footer() {
  const tenant = useTenantOptional();
  const org = tenant?.organization;
  const { t } = useLocale();
  // Same label as the menu: tours with site categories call the list "All Sites"
  const { categories } = useOrgSites(org?.slug);
  const currentYear = new Date().getFullYear();

  const p = (path: string) => org ? `/t/${org.slug}${path}` : path;

  return (
    <footer className="border-t border-gray-200 bg-white">
      <div className="container mx-auto px-4 py-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 mb-4">{t('Quick Links')}</p>
        <div className="grid grid-cols-2 gap-x-6 gap-y-3">
          <Link href={p('/about')} className="flex items-center gap-2 text-sm text-gray-700 hover:text-primary transition-colors">
            <Info className="w-4 h-4 text-primary shrink-0" />
            {t('About')}
          </Link>
          <Link href={p('/how-to-use')} className="flex items-center gap-2 text-sm text-gray-700 hover:text-primary transition-colors">
            <HelpCircle className="w-4 h-4 text-primary shrink-0" />
            {t('How to Use')}
          </Link>
          <Link href={p('/historic-sites')} className="flex items-center gap-2 text-sm text-gray-700 hover:text-primary transition-colors">
            <MapPin className="w-4 h-4 text-primary shrink-0" />
            {t(categories.length > 0 ? 'All Sites' : 'Historic Sites')}
          </Link>
          <Link href={p('/create-your-tour')} className="flex items-center gap-2 text-sm text-gray-700 hover:text-primary transition-colors">
            <Route className="w-4 h-4 text-primary shrink-0" />
            {t('Create Your Tour')}
          </Link>
          <Link href={p('/curated-tours')} className="flex items-center gap-2 text-sm text-gray-700 hover:text-primary transition-colors">
            <Bookmark className="w-4 h-4 text-primary shrink-0" />
            {t('Curated Tours')}
          </Link>
          <Link href={p('/contact')} className="flex items-center gap-2 text-sm text-gray-700 hover:text-primary transition-colors">
            <Mail className="w-4 h-4 text-primary shrink-0" />
            {t('Contact')}
          </Link>
          {donateUrl(org?.slug) ? (
            <a href={donateUrl(org?.slug)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-gray-700 hover:text-primary transition-colors">
              <Heart className="w-4 h-4 text-primary shrink-0" />
              {t('Support Us')}
            </a>
          ) : (
            <Link href={p('/contact')} className="flex items-center gap-2 text-sm text-gray-700 hover:text-primary transition-colors">
              <Heart className="w-4 h-4 text-primary shrink-0" />
              {t('Support Us')}
            </Link>
          )}
          {termsFor(org?.slug) && (
            <Link href={p('/terms')} className="flex items-center gap-2 text-sm text-gray-700 hover:text-primary transition-colors">
              <FileText className="w-4 h-4 text-primary shrink-0" />
              {t('Terms of Use')}
            </Link>
          )}
          <ShareAppButton />
        </div>
      </div>

      <div className="bg-primary">
        <div className="container mx-auto px-4 py-4 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex flex-col items-center gap-0.5">
            <p className="text-sm text-white whitespace-nowrap">
              &copy; {currentYear} {org ? org.name : 'Southampton Village Walking Tour'}.
            </p>
            <p className="text-sm text-white whitespace-nowrap">{t('All rights reserved.')}</p>
            {!org && (
              <p className="text-xs text-white/75">
                Designed and Developed by{' '}
                <a
                  href="https://thorncreativemarketing.us/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-white transition-colors"
                >
                  Thorn Creative Marketing
                </a>
              </p>
            )}
          </div>
          {org && (
            <a
              href="https://thorncreativemarketing.us/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center gap-0.5 text-sm text-white/80 hover:text-white transition-colors"
            >
              <span className="whitespace-nowrap">{t('App developed by:')}</span>
              <span className="whitespace-nowrap">Thorn Creative Marketing</span>
            </a>
          )}
        </div>
      </div>
    </footer>
  );
}
