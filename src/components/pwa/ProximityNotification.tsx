'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { X, MapPin, Play, Pause, Square, Loader2, BookOpen, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNotificationStore } from '@/stores/notification-store';
import { useAudioPlayer } from '@/hooks/use-audio-player';
import { speak } from '@/lib/speech';
import type { ProximityAlert } from '@/types';
import { useTenantOptional } from '@/lib/context/tenant-context';
import { useLocale } from '@/lib/i18n/client';

interface ProximityNotificationProps {
  alert: ProximityAlert;
  onDismiss?: () => void;
  nextStop?: { name: string; distanceMeters: number };
  isFinalStop?: boolean;
  /** Tapping Next Stop: show the way there (e.g. bring the route map into view) */
  onNextStop?: () => void;
}

function formatFt(meters: number): string {
  const feet = meters * 3.28084;
  if (feet < 1000) return `${Math.round(feet)} ft`;
  return `${(feet / 5280).toFixed(1)} mi`;
}

export function ProximityNotification({
  alert,
  onDismiss,
  nextStop,
  isFinalStop = false,
  onNextStop,
}: ProximityNotificationProps) {
  const { dismissAlert } = useNotificationStore();
  const [visible, setVisible] = useState(true);
  const { t } = useLocale();
  const orgSlug = useTenantOptional()?.organization.slug;

  const { isPlaying, currentSiteId, progress, duration, isLoading, progressPercent, load, toggle, stop } =
    useAudioPlayer();

  const hasAudio = !!alert.audioUrl;
  const isCurrentSite = currentSiteId === alert.siteId;

  // Pre-load audio on mount so tap-to-play is instant
  useEffect(() => {
    if (hasAudio && alert.audioUrl) {
      load(alert.audioUrl, alert.siteId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDismiss = () => {
    if (isCurrentSite && isPlaying) stop();
    dismissAlert(alert.siteId);
    setVisible(false);
    onDismiss?.();
  };

  const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  if (!visible) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 z-[60] animate-in slide-in-from-bottom-5 fade-in duration-300">
      <div className="bg-white rounded-2xl shadow-2xl overflow-hidden max-w-md mx-auto border border-gray-100">

        {/* Site photo */}
        {alert.imageUrl && (
          <div className="relative w-full h-40">
            <Image
              src={alert.imageUrl}
              alt={alert.siteName}
              fill
              className="object-cover"
              sizes="(max-width: 448px) 100vw, 448px"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
            {/* Close button over photo */}
            <button
              onClick={handleDismiss}
              className="absolute top-2 right-2 bg-black/40 hover:bg-black/60 rounded-full p-1.5 text-white"
            >
              <X className="w-4 h-4" />
            </button>
            {/* Site name over photo */}
            <div className="absolute bottom-0 left-0 right-0 px-4 pb-3">
              <div className="flex items-center gap-1.5 mb-0.5">
                <MapPin className="w-3.5 h-3.5 text-primary" />
                <span className="text-xs text-white/80 font-medium uppercase tracking-wide">{t("You've Arrived")}</span>
              </div>
              <h4 className="font-bold text-white text-base leading-snug">{alert.siteName}</h4>
            </div>
          </div>
        )}

        {/* Header (no photo fallback) */}
        {!alert.imageUrl && (
          <div className="flex items-start gap-3 px-4 pt-4 pb-2">
            <div className="flex-shrink-0 p-2 bg-primary/10 rounded-full">
              <MapPin className="w-5 h-5 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs text-primary font-semibold uppercase tracking-wide">{t("You've Arrived")}</p>
              <h4 className="font-bold text-base leading-snug">{alert.siteName}</h4>
            </div>
            <button onClick={handleDismiss} className="flex-shrink-0 p-1.5 text-gray-400 hover:text-gray-600 rounded-full">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="px-4 pb-4 space-y-3 pt-3">
          {/* Description */}
          {alert.transcript && (
            <p className="text-sm text-gray-600 leading-relaxed line-clamp-3">
              {alert.transcript}
            </p>
          )}

          {/* Audio player */}
          {hasAudio && (
            <div className="flex items-center gap-3 bg-gray-50 rounded-xl p-3">
              <button
                onClick={toggle}
                disabled={isLoading}
                className="flex-shrink-0 w-12 h-12 rounded-full bg-primary text-white flex items-center justify-center shadow disabled:opacity-60"
              >
                {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> :
                  isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
              </button>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-gray-500 mb-1">
                  {isLoading ? t('Loading…') : isPlaying ? t('Playing audio tour') : t('Tap to hear audio')}
                </p>
                <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
                  <div className="h-full bg-primary transition-all" style={{ width: `${progressPercent}%` }} />
                </div>
                {duration > 0 && (
                  <div className="flex justify-between mt-0.5 text-xs text-gray-400">
                    <span>{formatTime(progress)}</span>
                    <span>{formatTime(duration)}</span>
                  </div>
                )}
              </div>
              {(isPlaying || isCurrentSite) && (
                <button onClick={() => stop()} className="flex-shrink-0 w-8 h-8 rounded-full bg-red-100 text-red-500 flex items-center justify-center">
                  <Square className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2 pt-1">
            <Link
              href={`${orgSlug ? `/t/${orgSlug}` : ''}/location/${alert.siteId}`}
              className="flex-1 flex items-center justify-center gap-1.5 border border-gray-200 rounded-lg px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              <BookOpen className="w-4 h-4" />
              {t('Full Details')}
            </Link>
            {nextStop ? (
              <button
                onClick={() => {
                  speak(t('Now heading to {name}.', { name: nextStop.name }));
                  handleDismiss();
                  onNextStop?.();
                }}
                className="flex-1 flex items-center justify-center gap-1.5 bg-gray-900 hover:bg-black text-white rounded-lg px-3 py-2 text-sm font-semibold"
              >
                {t('Next Stop')}
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : isFinalStop ? (
              <button
                onClick={handleDismiss}
                className="flex-1 flex items-center justify-center gap-1.5 bg-primary hover:bg-primary/80 text-white rounded-lg px-3 py-2 text-sm font-semibold"
              >
                {t('Tour Complete')}
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={handleDismiss}
                className="flex-1 flex items-center justify-center gap-1.5 bg-primary hover:bg-primary/80 text-white rounded-lg px-3 py-2 text-sm font-semibold"
              >
                {t('Continue')}
              </button>
            )}
          </div>

          {/* Next stop distance label */}
          {nextStop && (
            <p className="text-xs text-center text-gray-400">{nextStop.name} · {t('{distance} away', { distance: formatFt(nextStop.distanceMeters) })}</p>
          )}
        </div>
      </div>
    </div>
  );
}

export function ProximityNotificationContainer() {
  const { recentAlerts, enabled, showTourCompletePrompt } = useNotificationStore();
  const [currentAlert, setCurrentAlert] = useState<ProximityAlert | null>(null);

  useEffect(() => {
    if (enabled && recentAlerts.length > 0) {
      setCurrentAlert(recentAlerts[0]);
    }
  }, [recentAlerts, enabled]);

  // Hide arrival card when tour complete prompt fires (with delay so user sees site info first)
  useEffect(() => {
    if (!showTourCompletePrompt) return;
    const timer = setTimeout(() => setCurrentAlert(null), 8000);
    return () => clearTimeout(timer);
  }, [showTourCompletePrompt]);

  if (!currentAlert) return null;

  return (
    <ProximityNotification
      alert={currentAlert}
      onDismiss={() => setCurrentAlert(null)}
    />
  );
}
