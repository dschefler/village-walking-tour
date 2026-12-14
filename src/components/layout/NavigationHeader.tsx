'use client';

import { showsNameBesideLogo } from '@/lib/tenant-features';
import { useState, useEffect } from 'react';
import type { OrgCuratedTour } from '@/types';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Image from 'next/image';
import { Menu, X, MapPin, HelpCircle, Mail, Route, RefreshCw, Info, Bookmark, Search, FileText } from 'lucide-react';
import { termsFor } from '@/lib/terms';
import { OpenInstallButton } from '@/components/pwa/OpenInstallButton';
import { HideWhenInstalled } from '@/components/pwa/HideWhenInstalled';
import { Button } from '@/components/ui/button';
import { HistoricSitesDropdown } from './HistoricSitesDropdown';
import { CuratedToursDropdown } from './CuratedToursDropdown';
import { useOrgSites } from '@/hooks/use-org-sites';
import { useTenantOptional } from '@/lib/context/tenant-context';
import { useLocale } from '@/lib/i18n/client';
import { LanguageToggle } from './LanguageToggle';

async function refreshApp() {
  if ('serviceWorker' in navigator) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map(r => r.unregister()));
  }
  if ('caches' in window) {
    const names = await caches.keys();
    await Promise.all(names.map(n => caches.delete(n)));
  }
  window.location.reload();
}

interface NavigationHeaderProps {
  transparent?: boolean;
  orgSlug?: string;
}

export function NavigationHeader({ transparent = false, orgSlug }: NavigationHeaderProps) {
  const tenant = useTenantOptional();
  const org = tenant?.organization;
  const { t } = useLocale();

  // If orgSlug is provided, prefix tenant links with /t/{orgSlug}
  const prefix = orgSlug ? `/t/${orgSlug}` : '';
  const isTenant = !!orgSlug;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // The open menu scrolls on its own; keep the page behind it still
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [mobileMenuOpen]);
  const { categories: siteCategories } = useOrgSites(orgSlug);
  const [curatedTours, setCuratedTours] = useState<OrgCuratedTour[]>([]);

  useEffect(() => {
    if (!orgSlug) return;
    fetch(`/api/curated-tours?orgSlug=${orgSlug}`)
      .then((r) => r.ok ? r.json() : [])
      .then((data) => setCuratedTours(data))
      .catch(() => {});
  }, [orgSlug]);

  // Determine logo and name
  const logoSrc = (isTenant && org?.logo_url) || '/logo.png';
  const siteName = isTenant ? (org?.name || '') : 'Southampton Village';

  const headerClass = transparent
    ? 'w-full z-50 bg-transparent'
    : 'sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60';

  const textClass = transparent ? 'text-white' : '';
  const hoverClass = transparent ? 'hover:text-primary hover:bg-white/60' : 'hover:text-primary hover:bg-gray-100';

  // Tenant tours show their secondary (accent) color on menu icons and under the current page.
  const pathname = usePathname();
  const iconAccent = isTenant ? 'text-secondary' : '';
  const activeClass = (path: string) =>
    isTenant && pathname?.startsWith(`${prefix}${path}`)
      ? 'rounded-b-none shadow-[inset_0_-2px_0_0_hsl(var(--secondary))]'
      : '';

  return (
    <header className={headerClass}>
      <div className="container mx-auto px-4">
        <div className="flex h-14 items-center justify-between">
          {/* Logo / Site Name — orgs with a custom domain land on `/` (their public homepage) */}
          <Link href={isTenant && !org?.custom_domain ? `${prefix}` : '/'} className={`flex items-center gap-2 font-semibold ${textClass}`}>
            <Image
              src={logoSrc}
              alt={siteName || 'Walking Tour'}
              width={48}
              height={48}
              className="rounded-full"
            />
            {showsNameBesideLogo(isTenant ? orgSlug : null) && <span className="text-sm">{siteName}</span>}
          </Link>

          {/* Desktop Navigation */}
          <nav className={`hidden md:flex items-center gap-1 ${textClass}`}>
            <Button variant="ghost" asChild className={`${hoverClass} ${activeClass('/about')}`}>
              <Link href={`${prefix}/about`} className={`flex items-center gap-2 ${textClass}`}>
                <Info className={`w-4 h-4 ${iconAccent}`} />
                {t('About')}
              </Link>
            </Button>
            <Button variant="ghost" asChild className={`${hoverClass} ${activeClass('/how-to-use')}`}>
              <Link href={`${prefix}/how-to-use`} className={`flex items-center gap-2 ${textClass}`}>
                <HelpCircle className={`w-4 h-4 ${iconAccent}`} />
                {t('How to Use')}
              </Link>
            </Button>
            <HistoricSitesDropdown transparent={transparent} orgSlug={orgSlug} />
            <Button variant="ghost" asChild className={`${hoverClass} ${activeClass('/create-your-tour')}`}>
              <Link href={`${prefix}/create-your-tour`} className={`flex items-center gap-2 ${textClass}`}>
                <Route className={`w-4 h-4 ${iconAccent}`} />
                {t('Create Your Tour')}
              </Link>
            </Button>
            <CuratedToursDropdown transparent={transparent} orgSlug={orgSlug} tours={curatedTours} />
            <Button variant="ghost" asChild className={`${hoverClass} ${activeClass('/contact')}`}>
              <Link href={`${prefix}/contact`} className={`flex items-center gap-2 ${textClass}`}>
                <Mail className={`w-4 h-4 ${iconAccent}`} />
                {t('Contact')}
              </Link>
            </Button>
            <LanguageToggle transparent={transparent} />
            {isTenant && (
              <Button variant="ghost" size="icon" asChild className={`${hoverClass} ${textClass}`}>
                <Link href={`${prefix}/historic-sites?search=1`} title={t('Search')} aria-label={t('Search')}>
                  <Search className="w-4 h-4" />
                </Link>
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              className={`${hoverClass} ${textClass}`}
              onClick={refreshApp}
              title={t('Refresh app content')}
              aria-label={t('Refresh app content')}
            >
              <RefreshCw className="w-4 h-4" />
            </Button>
          </nav>

          {/* Mobile: refresh + hamburger always visible */}
          <div className="md:hidden flex items-center gap-1">
            {isTenant && (
              <Button variant="ghost" size="icon" asChild className={`${textClass} ${hoverClass}`}>
                <Link href={`${prefix}/historic-sites?search=1`} title={t('Search')} aria-label={t('Search')}>
                  <Search className="w-5 h-5" />
                </Link>
              </Button>
            )}
            <LanguageToggle transparent={transparent} />
            <Button
              variant="ghost"
              size="icon"
              className={`${textClass} ${hoverClass}`}
              onClick={refreshApp}
              title={t('Refresh app content')}
              aria-label={t('Refresh app content')}
            >
              <RefreshCw className="w-5 h-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className={`${textClass} ${hoverClass}`}
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? t('Close menu') : t('Open menu')}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </Button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {mobileMenuOpen && (
          <nav className={`md:hidden py-4 space-y-2 max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain ${transparent ? 'bg-black/80 rounded-lg px-2' : 'border-t'}`}>
            <Link
              href={`${prefix}/about`}
              className={`flex items-center gap-3 px-2 py-2 rounded-lg ${hoverClass} ${textClass}`}
              onClick={() => setMobileMenuOpen(false)}
            >
              <Info className={`w-5 h-5 ${iconAccent}`} />
              <span>{t('About')}</span>
            </Link>
            <Link
              href={`${prefix}/how-to-use`}
              className={`flex items-center gap-3 px-2 py-2 rounded-lg ${hoverClass} ${textClass}`}
              onClick={() => setMobileMenuOpen(false)}
            >
              <HelpCircle className={`w-5 h-5 ${iconAccent}`} />
              <span>{t('How to Use')}</span>
            </Link>
            <Link
              href={`${prefix}/historic-sites`}
              className={`flex items-center gap-3 px-2 py-2 rounded-lg ${hoverClass} ${textClass}`}
              onClick={() => setMobileMenuOpen(false)}
            >
              <MapPin className={`w-5 h-5 ${iconAccent}`} />
              <span>{t(siteCategories.length > 0 ? 'All Sites' : 'Historic Sites')}</span>
            </Link>
            {siteCategories.map(({ key, label, color, icon: Icon }) => (
              <Link
                key={key}
                href={`${prefix}/historic-sites?category=${key}`}
                className={`flex items-center gap-3 pl-10 pr-2 py-1.5 rounded-lg text-sm ${hoverClass} ${textClass}`}
                onClick={() => setMobileMenuOpen(false)}
              >
                <span className="flex items-center justify-center w-5 h-5 rounded-full flex-shrink-0" style={{ backgroundColor: color }}>
                  <Icon className="w-3 h-3 text-white" aria-hidden="true" />
                </span>
                <span>{t(label)}</span>
              </Link>
            ))}
            <Link
              href={`${prefix}/create-your-tour`}
              className={`flex items-center gap-3 px-2 py-2 rounded-lg ${hoverClass} ${textClass}`}
              onClick={() => setMobileMenuOpen(false)}
            >
              <Route className={`w-5 h-5 ${iconAccent}`} />
              <span>{t('Create Your Tour')}</span>
            </Link>
            {curatedTours.length > 0 && (
              <Link
                href={`${prefix}/curated-tours`}
                className={`flex items-center gap-3 px-2 py-2 rounded-lg ${hoverClass} ${textClass}`}
                onClick={() => setMobileMenuOpen(false)}
              >
                <Bookmark className={`w-5 h-5 ${iconAccent}`} />
                <span>{t('Curated Tours')}</span>
              </Link>
            )}
            <Link
              href={`${prefix}/contact`}
              className={`flex items-center gap-3 px-2 py-2 rounded-lg ${hoverClass} ${textClass}`}
              onClick={() => setMobileMenuOpen(false)}
            >
              <Mail className={`w-5 h-5 ${iconAccent}`} />
              <span>{t('Contact')}</span>
            </Link>
            {termsFor(orgSlug) && (
              <Link
                href={`${prefix}/terms`}
                className={`flex items-center gap-3 px-2 py-2 rounded-lg ${hoverClass} ${textClass}`}
                onClick={() => setMobileMenuOpen(false)}
              >
                <FileText className={`w-5 h-5 ${iconAccent}`} />
                <span>{t('Terms of Use')}</span>
              </Link>
            )}
            {isTenant && (
              <HideWhenInstalled>
                <OpenInstallButton
                  className={`flex items-center gap-3 px-2 py-2 rounded-lg w-full text-left ${hoverClass} ${textClass}`}
                  onClick={() => setMobileMenuOpen(false)}
                />
              </HideWhenInstalled>
            )}
            <button
              className={`flex items-center gap-3 px-2 py-2 rounded-lg w-full text-left ${hoverClass} ${textClass}`}
              onClick={() => { setMobileMenuOpen(false); refreshApp(); }}
            >
              <RefreshCw className="w-5 h-5" />
              <span>{t('Refresh Content')}</span>
            </button>
          </nav>
        )}
      </div>
    </header>
  );
}
