'use client';

import { useEffect, useCallback, useRef } from 'react';
import { useGeolocation } from './use-geolocation';
import { useNotificationStore } from '@/stores/notification-store';
import { useTourStore } from '@/stores/tour-store';
import { calculateDistance, getStorageMediaUrl } from '@/lib/utils';
import { speakSequence } from '@/lib/speech';
import { useAudioStore } from '@/stores/audio-store';
import { arrivalsGeneration } from '@/lib/tour-session';
import { funFactsEnabled } from '@/lib/tenant-features';
import { useTenantOptional } from '@/lib/context/tenant-context';
import { useLocale } from '@/lib/i18n/client';
import type { Site, ProximityAlert } from '@/types';
import { siteThumbnail } from '@/lib/site-images';

interface UseProximityNotificationsOptions {
  sites: Site[];
  tourId?: string;
  onAlert?: (alert: ProximityAlert) => void;
  checkIntervalMs?: number;
  finalSiteId?: string;
  onFinalDestinationReached?: (siteName: string) => void;
  // Provide the page's own GPS location to avoid a second watchPosition call
  externalUserLocation?: { latitude: number; longitude: number } | null;
}

export function useProximityNotifications({
  sites,
  tourId,
  onAlert,
  checkIntervalMs = 5000,
  finalSiteId,
  onFinalDestinationReached,
  externalUserLocation,
}: UseProximityNotificationsOptions) {
  const { userLocation: internalLocation, isTracking, startTracking } = useGeolocation();

  // Use the page's GPS if provided, otherwise fall back to internal tracking
  const hasExternal = externalUserLocation !== undefined;
  const userLocation = hasExternal ? externalUserLocation : internalLocation;
  const {
    enabled,
    radiusMeters,
    canAlertForSite,
    recordAlertTime,
    addAlert,
  } = useNotificationStore();
  const { markSiteVisited } = useTourStore();
  const { t } = useLocale();
  const orgSlug = useTenantOptional()?.organization.slug;

  const lastCheckRef = useRef<number>(0);
  /** Stops already announced on this walk (each is announced once), kept for
   *  the visit so returning from a stop's details page doesn't repeat it */
  const walkKey = 'wt-arrived:' + sites.map((s) => s.id).sort().join(',');
  const alertedRef = useRef<Set<string>>(new Set());
  const alertedKeyRef = useRef('');
  const genKey = walkKey + '#' + arrivalsGeneration();
  if (alertedKeyRef.current !== genKey) {
    alertedKeyRef.current = genKey;
    let saved: string[] = [];
    try { saved = JSON.parse(sessionStorage.getItem(walkKey) || '[]'); } catch { /* none */ }
    alertedRef.current = new Set(saved);
  }
  /** The stop announced last, and when */
  const lastArrivalRef = useRef<{ id: string; at: number } | null>(null);
  const sitesRef = useRef(sites);
  sitesRef.current = sites;

  const checkProximity = useCallback(() => {
    if (!enabled || !userLocation) return;

    const now = Date.now();
    if (now - lastCheckRef.current < checkIntervalMs) return;
    lastCheckRef.current = now;

    // One arrival at a time. Stops on State Street can sit within a few dozen
    // feet of each other, so without this one GPS reading announced several
    // stops back to back (and could reach the last stop and end the tour).
    const loc = userLocation;
    const radiusFor = (s: Site) => (s.is_area ? Math.max(radiusMeters, s.area_radius_m || 150) : radiusMeters);
    const distTo = (s: Site) => calculateDistance(loc.latitude, loc.longitude, s.latitude, s.longitude);

    // Still standing at the stop just announced: don't announce its neighbors
    const last = lastArrivalRef.current;
    if (last) {
      const lastSite = sitesRef.current.find((s) => s.id === last.id);
      const stillThere = lastSite && !lastSite.is_area && distTo(lastSite) <= Math.max(radiusMeters * 2, 30);
      if (stillThere || now - last.at < 20000) return;
    }

    const candidates = sitesRef.current
      .filter((s) => !alertedRef.current.has(s.id))
      .map((s) => ({ site: s, distance: distTo(s) }))
      .filter(({ site, distance }) => distance <= radiusFor(site) && canAlertForSite(site.id))
      // Stops before neighborhoods; then the closest
      .sort((a, b) => Number(!!a.site.is_area) - Number(!!b.site.is_area) || a.distance - b.distance);

    for (const { site, distance } of candidates.slice(0, 1)) {
      {
        // Extract primary image URL from site media if present (SiteItem passes media[])
        const siteWithMedia = site as Site & { media?: { storage_path: string; is_primary: boolean }[] };
        const primaryMedia = siteThumbnail(siteWithMedia);
        const imageUrl = primaryMedia?.storage_path
          ? getStorageMediaUrl(primaryMedia.storage_path)
          : null;

        alertedRef.current.add(site.id);
        try { sessionStorage.setItem(alertedKeyRef.current.split('#')[0], JSON.stringify(Array.from(alertedRef.current))); } catch { /* private mode */ }
        lastArrivalRef.current = { id: site.id, at: now };

        // The last stop only finishes the tour once the walker has been to at
        // least half of the others (it may simply be next door to an early stop)
        const others = sitesRef.current.filter((s) => s.id !== site.id);
        const visitedOthers = others.filter((s) => alertedRef.current.has(s.id)).length;
        const isLastStop = !!(finalSiteId && site.id === finalSiteId) && visitedOthers >= Math.ceil(others.length / 2);

        const alert: ProximityAlert = {
          isFinal: isLastStop,
          siteId: site.id,
          siteName: site.name,
          distance,
          timestamp: new Date().toISOString(),
          audioUrl: site.audio_url,
          transcript: site.description,
          imageUrl,
        };

        recordAlertTime(site.id);
        addAlert(alert);
        onAlert?.(alert);

        // Verbal arrival announcement sequence
        const speechParts: string[] = [t("You've arrived at {name}.", { name: site.name })];
        if (alert.audioUrl) speechParts.push(t('Tap to hear the audio guide.'));
        if (alert.transcript) speechParts.push(funFactsEnabled(orgSlug) ? t('Tap to read details and fun facts.') : t('Tap Full Details to learn more.'));
        if (isLastStop) speechParts.push(t("You've completed your tour. Well done!"));
        else speechParts.push(t("Tap Next Stop when you're ready to continue."));
        // Never talk over the stop audio the walker is listening to
        if (!useAudioStore.getState().isPlaying) speakSequence(speechParts);

        // Auto-stamp the site as visited for the tour
        if (tourId) {
          markSiteVisited(tourId, site.id);
        }

        // Try to show native notification if supported
        showNativeNotification(alert, t("You've Arrived"), site.name);

        // Tour-complete prompt is triggered by TourNotificationContainer when user
        // dismisses the arrival card for the final stop (not on a timer).
        if (isLastStop) {
          onFinalDestinationReached?.(site.name);
        }
      }
    }
  }, [
    enabled,
    userLocation,
    radiusMeters,
    canAlertForSite,
    recordAlertTime,
    addAlert,
    onAlert,
    checkIntervalMs,
    finalSiteId,
    onFinalDestinationReached,
    tourId,
    markSiteVisited,
  ]);

  // Only start internal tracking when no external location is provided
  useEffect(() => {
    if (hasExternal) return;
    if (enabled && !isTracking) {
      startTracking();
    }
  }, [hasExternal, enabled, isTracking, startTracking]);

  // Check proximity when location updates
  useEffect(() => {
    if (userLocation) {
      checkProximity();
    }
  }, [userLocation, checkProximity]);

  // Also check on interval
  useEffect(() => {
    if (!enabled) return;

    const interval = setInterval(checkProximity, checkIntervalMs);
    return () => clearInterval(interval);
  }, [enabled, checkProximity, checkIntervalMs]);

  return {
    isTracking,
    userLocation,
  };
}

async function showNativeNotification(alert: ProximityAlert, title: string, body: string) {
  if (!('Notification' in window)) return;

  if (Notification.permission === 'default') {
    await Notification.requestPermission();
  }

  if (Notification.permission === 'granted') {
    // An arrival, not a distance: "17m away" read as 17 minutes
    new Notification(title, {
      body,
      icon: '/icons/icon-192x192.png',
      tag: `proximity-${alert.siteId}`,
    });
  }
}

export function useRequestNotificationPermission() {
  const requestPermission = useCallback(async () => {
    if (!('Notification' in window)) {
      return 'unsupported';
    }

    if (Notification.permission === 'granted') {
      return 'granted';
    }

    if (Notification.permission === 'denied') {
      return 'denied';
    }

    const result = await Notification.requestPermission();
    return result;
  }, []);

  return {
    requestPermission,
    permission:
      typeof window !== 'undefined' && 'Notification' in window
        ? Notification.permission
        : 'unsupported',
  };
}
