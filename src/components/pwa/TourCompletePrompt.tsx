'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { X, MapPin, Route, PartyPopper } from 'lucide-react';
import { useNotificationStore } from '@/stores/notification-store';
import { useTenantOptional } from '@/lib/context/tenant-context';
import { useLocale } from '@/lib/i18n/client';
import { useRouter } from 'next/navigation';
import { hasCompletionPage } from '@/lib/tenant-features';
import { endActiveTour } from '@/lib/tour-session';

interface TourCompletePromptProps {
  onDismiss?: () => void;
  autoHideMs?: number;
}

export function TourCompletePrompt({
  onDismiss,
  autoHideMs = 30000,
}: TourCompletePromptProps) {
  const { showTourCompletePrompt, completedSiteName, dismissTourComplete } = useNotificationStore();
  const [visible, setVisible] = useState(false);
  const { t } = useLocale();
  const orgSlug = useTenantOptional()?.organization.slug;
  const prefix = orgSlug ? `/t/${orgSlug}` : '';

  const router = useRouter();
  const toCompletionPage = hasCompletionPage(orgSlug);

  // Tours with a Tour Complete page go there (feedback / support / another tour)
  useEffect(() => {
    if (!showTourCompletePrompt || !toCompletionPage) return;
    dismissTourComplete();
    endActiveTour();
    router.push(`${prefix}/tour-complete`);
  }, [showTourCompletePrompt, toCompletionPage, dismissTourComplete, prefix, router]);

  useEffect(() => {
    if (showTourCompletePrompt && !toCompletionPage) {
      // Small delay to let the arrival notification show first
      const showTimer = setTimeout(() => {
        setVisible(true);
      }, 3000);
      return () => clearTimeout(showTimer);
    }
  }, [showTourCompletePrompt]);

  useEffect(() => {
    if (visible && autoHideMs > 0) {
      const timer = setTimeout(() => {
        handleDismiss();
      }, autoHideMs);
      return () => clearTimeout(timer);
    }
  }, [visible, autoHideMs]);

  const handleDismiss = () => {
    setVisible(false);
    dismissTourComplete();
    onDismiss?.();
  };

  if (!visible || !showTourCompletePrompt) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 z-50 animate-in slide-in-from-bottom-5 fade-in duration-300">
      <div className="bg-gradient-to-r from-primary to-primary/60 border rounded-lg shadow-xl p-5 max-w-md mx-auto text-white">
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0 p-2 bg-white/20 rounded-full">
            <PartyPopper className="w-6 h-6 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="font-bold text-lg">{t("You've Arrived!")}</h4>
            {completedSiteName && (
              <p className="text-sm text-white/90 mt-1">
                {t('Welcome to {name}', { name: completedSiteName })}
              </p>
            )}
            <p className="text-sm text-white/80 mt-2">
              {t('Would you like to explore more historical sites?')}
            </p>
          </div>
          <button
            className="flex-shrink-0 h-8 w-8 flex items-center justify-center text-white hover:bg-white/20 rounded-full"
            onClick={handleDismiss}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="mt-4 flex gap-2">
          <Link
            href={`${prefix}/historic-sites`}
            className="flex-1 flex items-center justify-center gap-1.5 bg-white text-primary rounded-md px-3 py-2 text-sm font-semibold hover:bg-white/90"
          >
            <MapPin className="w-4 h-4" />
            {t('Browse Sites')}
          </Link>
          <Link
            href={`${prefix}/create-your-tour`}
            className="flex-1 flex items-center justify-center gap-1.5 border border-white text-white rounded-md px-3 py-2 text-sm font-semibold hover:bg-white/20"
          >
            <Route className="w-4 h-4" />
            {t('New Tour')}
          </Link>
        </div>
        <button
          onClick={handleDismiss}
          className="mt-3 text-xs text-white/60 hover:text-white/80 w-full text-center"
        >
          {t("No thanks, I'm done for today")}
        </button>
      </div>
    </div>
  );
}

export function TourCompletePromptContainer() {
  const { showTourCompletePrompt } = useNotificationStore();

  if (!showTourCompletePrompt) return null;

  return <TourCompletePrompt />;
}
