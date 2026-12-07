'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Globe, Smartphone, X, Share, MoreHorizontal, MoreVertical, PlusSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLocale } from '@/lib/i18n/client';
import { termsFor } from '@/lib/terms';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type Platform = 'android-prompt' | 'android' | 'ios-safari' | 'in-app' | 'desktop';

/** Event other components dispatch to reopen the card (home page "Add to Home Screen" button) */
export const OPEN_INSTALL_EVENT = 'wt-open-install';

// Captured as early as possible: Chrome fires it once, often before React mounts
let savedPrompt: BeforeInstallPromptEvent | null = null;
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    savedPrompt = e as BeforeInstallPromptEvent;
  });
}

function isStandalone(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true;
}

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Mac') && 'ontouchend' in document);
  const android = /Android/i.test(ua);
  // Browsers built into other apps can't add anything to the home screen
  if ((ios || android) && /FBAN|FBAV|FB_IAB|Instagram|LinkedInApp|Snapchat|Line\/|Twitter|TikTok|musical_ly|GSA\/|Pinterest/i.test(ua)) return 'in-app';
  if (ios) return 'ios-safari';
  if (android) return savedPrompt ? 'android-prompt' : 'android';
  return 'desktop';
}

/**
 * One-time card on phones explaining the two ways to use the tour: keep using
 * it in the browser, or add it to the home screen. Android gets a one-tap
 * install button; iPhone (where Apple allows no button) gets the Safari steps.
 * Waits for the Terms screen to be accepted first.
 */
export function InstallChoice({ orgSlug, appName }: { orgSlug: string; appName: string }) {
  const { t } = useLocale();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [platform, setPlatform] = useState<Platform>('desktop');
  const storageKey = `wt-install-choice:${orgSlug}`;

  useEffect(() => {
    if (isStandalone()) return;
    setPlatform(detectPlatform());

    const onPrompt = () => setPlatform((p) => (p === 'android' ? 'android-prompt' : p));
    const onInstalled = () => { setOpen(false); remember(); };
    const onOpen = () => { setPlatform(detectPlatform()); setOpen(true); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    window.addEventListener(OPEN_INSTALL_EVENT, onOpen);

    // Show once per phone, after the Terms (if any) are accepted
    let seen = false;
    try { seen = !!localStorage.getItem(storageKey); } catch { /* ignore */ }
    const firstPlatform = detectPlatform();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let observer: MutationObserver | undefined;
    if (!seen && firstPlatform !== 'desktop') {
      const termsOk = () => !termsFor(orgSlug) || document.documentElement.hasAttribute('data-terms-ok');
      const showSoon = () => { timer = setTimeout(() => setOpen(true), 1200); };
      if (termsOk()) showSoon();
      else {
        observer = new MutationObserver(() => {
          if (termsOk()) { observer?.disconnect(); showSoon(); }
        });
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-terms-ok'] });
      }
    }

    return () => {
      clearTimeout(timer);
      observer?.disconnect();
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
      window.removeEventListener(OPEN_INSTALL_EVENT, onOpen);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgSlug]);

  function remember() {
    try { localStorage.setItem(storageKey, String(Date.now())); } catch { /* ignore */ }
  }

  const close = () => { setOpen(false); remember(); };

  const install = async () => {
    if (!savedPrompt) return;
    await savedPrompt.prompt();
    const { outcome } = await savedPrompt.userChoice;
    savedPrompt = null;
    if (outcome === 'accepted') close();
    else setPlatform('android');
  };

  if (!open || pathname?.endsWith('/terms')) return null;

  const step = (n: number, body: React.ReactNode) => (
    <li className="flex items-start gap-2.5">
      <span className="flex-shrink-0 w-5 h-5 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center mt-0.5">{n}</span>
      <span>{body}</span>
    </li>
  );

  return (
    <div className="fixed inset-0 z-[900] flex items-end sm:items-center justify-center bg-black/50" role="dialog" aria-modal="true" aria-labelledby="install-choice-title" onClick={close}>
      <div
        className="relative w-full sm:max-w-md max-h-[90dvh] overflow-y-auto bg-background text-foreground rounded-t-2xl sm:rounded-2xl shadow-2xl px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={close} className="absolute top-3 right-3 p-1.5 rounded-full hover:bg-muted" aria-label={t('Close')}>
          <X className="w-5 h-5" />
        </button>
        <h2 id="install-choice-title" className="text-lg font-bold pr-8">{t('Two ways to use {app}').replace('{app}', appName)}</h2>

        {/* Option 1: browser */}
        <div className="mt-4 rounded-xl border p-4">
          <div className="flex items-center gap-2 font-semibold">
            <Globe className="w-5 h-5 text-primary" aria-hidden="true" />
            {t('Use it in your browser')}
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            {t('Nothing to download. Everything works right here: maps, audio and tours.')}
          </p>
          <Button variant="outline" className="w-full mt-3" onClick={close}>
            {t('Continue in browser')}
          </Button>
        </div>

        {/* Option 2: home screen */}
        <div className="mt-3 rounded-xl border p-4">
          <div className="flex items-center gap-2 font-semibold">
            <Smartphone className="w-5 h-5 text-primary" aria-hidden="true" />
            {t('Add it to your home screen')}
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            {t('Opens like an app with one tap, full screen. Free, no app store.')}
          </p>

          {platform === 'android-prompt' && (
            <Button className="w-full mt-3" onClick={install}>
              {t('Add to Home Screen')}
            </Button>
          )}

          {platform === 'android' && (
            <ol className="mt-3 space-y-2 text-sm">
              {step(1, <>{t('Tap the menu')} <MoreVertical className="inline w-4 h-4 -mt-0.5" aria-label="⋮" /> {t('at the top right of your browser')}</>)}
              {step(2, <>{t('Tap')} <strong>{t('“Add to Home screen”')}</strong> {t('or')} <strong>{t('“Install app”')}</strong></>)}
            </ol>
          )}

          {platform === 'ios-safari' && (
            <ol className="mt-3 space-y-2 text-sm">
              {step(1, <>{t('Tap')} <Share className="inline w-4 h-4 -mt-0.5" aria-label={t('Share')} /> <strong>{t('Share')}</strong> {t('at the bottom of the screen. If you don’t see it, tap')} <MoreHorizontal className="inline w-4 h-4 -mt-0.5" aria-label="•••" /> {t('first.')}</>)}
              {step(2, <>{t('Scroll down and tap')} <PlusSquare className="inline w-4 h-4 -mt-0.5" aria-hidden="true" /> <strong>{t('“Add to Home Screen”')}</strong>. {t('If it’s not listed, tap “View More.”')}</>)}
              {step(3, <>{t('Tap')} <strong>{t('Add')}</strong>.</>)}
            </ol>
          )}

          {platform === 'in-app' && (
            <p className="mt-3 text-sm rounded-lg bg-secondary/15 p-3">
              {t('This page opened inside another app, which can’t add it to your home screen. Open it in Safari (iPhone) or Chrome (Android) first, using the app’s menu or “Open in browser” option.')}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
