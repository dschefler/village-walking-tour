'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { setAnalyticsOrg, track } from '@/lib/analytics';

/**
 * Sits in the tour layout: records each page visited and every tap on a link
 * that leaves the app (business websites, partner organizations, maps apps).
 */
export function AnalyticsTracker({ orgSlug }: { orgSlug: string }) {
  const pathname = usePathname();

  useEffect(() => {
    setAnalyticsOrg(orgSlug);
    return () => setAnalyticsOrg(null);
  }, [orgSlug]);

  useEffect(() => {
    track('page_view');
  }, [pathname]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!link) return;
      let url: URL;
      try { url = new URL(link.href, window.location.href); } catch { return; }
      const external = url.protocol === 'tel:' || url.protocol === 'mailto:' ||
        (/^https?:$/.test(url.protocol) && url.host !== window.location.host);
      if (!external) return;
      // Which stop the link was on: a list card, or the location page being viewed
      const card = link.closest('[data-site-id]');
      const siteId = card?.getAttribute('data-site-id') ??
        document.querySelector('[data-current-site-id]')?.getAttribute('data-current-site-id') ?? null;
      track('outbound_click', {
        site_id: siteId,
        url: url.protocol.startsWith('http') ? url.origin + url.pathname : url.protocol + url.pathname,
        domain: url.protocol.startsWith('http') ? url.hostname.replace(/^www\./, '') : url.protocol.replace(':', ''),
      });
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  return null;
}

/** Placed on a location page: counts the view and marks the stop for outbound-link tracking */
export function TrackLocationView({ siteId, categories }: { siteId: string; categories: string[] }) {
  useEffect(() => {
    track('location_view', { site_id: siteId, categories });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siteId]);
  return <span hidden data-current-site-id={siteId} />;
}
