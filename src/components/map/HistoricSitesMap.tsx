'use client';

import { useRef, useCallback, useEffect, useState } from 'react';
import Map, { Marker, NavigationControl, type MapRef } from 'react-map-gl';
import { Check, LocateFixed } from 'lucide-react';
import { useGeolocation } from '@/hooks/use-geolocation';
import { useLocale } from '@/lib/i18n/client';
import { calculateDistance, formatDistance } from '@/lib/utils';
import { MAPBOX_CONFIG } from '@/lib/mapbox/config';
import { AreaCircles } from './AreaCircles';
import { AmenityMarkers } from './AmenityMarkers';
import { getOrgAmenities } from '@/lib/map-amenities';
import { useTenantOptional } from '@/lib/context/tenant-context';
import { siteMarkerStyle } from '@/lib/site-categories';
import { getSiteLogo } from '@/lib/site-logos';
import { sitePinPosition } from '@/lib/area-pin';
import 'mapbox-gl/dist/mapbox-gl.css';

interface SiteItem {
  id: string;
  name: string;
  slug: string | null;
  latitude: number;
  longitude: number;
  is_area?: boolean;
  area_radius_m?: number;
  category?: string | null;
  categories?: string[] | null;
}

interface HistoricSitesMapProps {
  sites: SiteItem[];
  hoveredSiteId: string | null;
  onSiteClick?: (site: SiteItem) => void;
  selectedIds?: Set<string>;
  className?: string;
}

export function HistoricSitesMap({
  sites,
  hoveredSiteId,
  onSiteClick,
  selectedIds,
  className,
}: HistoricSitesMapProps) {
  const mapRef = useRef<MapRef>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const orgSlug = useTenantOptional()?.organization.slug;
  const amenities = getOrgAmenities(orgSlug);
  const { t } = useLocale();

  // Show visitors where they are before they pick a tour
  const { userLocation, startTracking } = useGeolocation({ maximumAge: 60000 });
  useEffect(() => { startTracking(); }, [startTracking]);
  const [farAway, setFarAway] = useState<number | null>(null);
  const placedUserRef = useRef(false);

  // Calculate map bounds from sites
  const getBounds = useCallback(() => {
    if (sites.length === 0) return null;

    const lngs = sites.map((s) => s.longitude);
    const lats = sites.map((s) => s.latitude);

    return {
      minLng: Math.min(...lngs) - 0.005,
      maxLng: Math.max(...lngs) + 0.005,
      minLat: Math.min(...lats) - 0.005,
      maxLat: Math.max(...lats) + 0.005,
    };
  }, [sites]);

  // Parents often hand over a freshly filtered array on every render; key on
  // the stops themselves so a hover or popup doesn't undo the visitor's zoom.
  const sitesKey = sites.map((s) => `${s.id}:${s.latitude},${s.longitude}`).join('|');
  const latest = useRef({ sites, getBounds });
  latest.current = { sites, getBounds };

  // Fit map to sites on load
  useEffect(() => {
    if (!mapLoaded || !mapRef.current || sites.length === 0) return;

    const bounds = latest.current.getBounds();
    if (bounds) {
      mapRef.current.fitBounds(
        [
          [bounds.minLng, bounds.minLat],
          [bounds.maxLng, bounds.maxLat],
        ],
        { padding: 50, duration: 1000 }
      );
    }
  }, [mapLoaded, sitesKey]);

  // Fly to hovered site
  useEffect(() => {
    if (!mapLoaded || !mapRef.current || !hoveredSiteId) return;

    const site = latest.current.sites.find((s) => s.id === hoveredSiteId);
    if (site) {
      mapRef.current.flyTo({
        center: [site.longitude, site.latitude],
        zoom: 16,
        duration: 500,
      });
    }
  }, [mapLoaded, hoveredSiteId]);

  // Fit the stops plus the visitor
  const showMeAndStops = useCallback(() => {
    const b = latest.current.getBounds();
    if (!mapRef.current || !b || !userLocation) return;
    mapRef.current.fitBounds(
      [
        [Math.min(b.minLng, userLocation.longitude), Math.min(b.minLat, userLocation.latitude)],
        [Math.max(b.maxLng, userLocation.longitude), Math.max(b.maxLat, userLocation.latitude)],
      ],
      { padding: 60, duration: 1000 }
    );
  }, [userLocation]);

  // First GPS fix: nearby visitors see themselves with the stops; farther
  // away, say how far and offer to show both (the map stays on the tour)
  useEffect(() => {
    if (!mapLoaded || !userLocation || placedUserRef.current || latest.current.sites.length === 0) return;
    placedUserRef.current = true;
    const nearest = Math.min(...latest.current.sites.map((s) =>
      calculateDistance(userLocation.latitude, userLocation.longitude, s.latitude, s.longitude)));
    if (nearest <= 1600) {
      // Let the fit-to-stops animation finish first
      setTimeout(showMeAndStops, 1100);
    } else {
      setFarAway(nearest);
    }
  }, [mapLoaded, userLocation, showMeAndStops]);

  const bounds = getBounds();
  const initialViewState = bounds
    ? {
        longitude: (bounds.minLng + bounds.maxLng) / 2,
        latitude: (bounds.minLat + bounds.maxLat) / 2,
        zoom: 14,
      }
    : {
        longitude: MAPBOX_CONFIG.defaultCenter[0],
        latitude: MAPBOX_CONFIG.defaultCenter[1],
        zoom: MAPBOX_CONFIG.defaultZoom,
      };

  return (
    <Map
      ref={mapRef}
      mapboxAccessToken={process.env.NEXT_PUBLIC_MAPBOX_TOKEN}
      initialViewState={initialViewState}
      style={{ width: '100%', height: '100%' }}
      mapStyle={MAPBOX_CONFIG.style}
      onLoad={() => setMapLoaded(true)}
      reuseMaps
    >
      <NavigationControl position="top-right" />

      {/* Where the visitor is */}
      {userLocation && (
        <Marker longitude={userLocation.longitude} latitude={userLocation.latitude} anchor="center" style={{ zIndex: 4 }}>
          <div className="relative" title={t('You are here')}>
            {/* Two staggered rings so the pulse is easy to spot */}
            <span className="absolute inset-0 -m-4 rounded-full bg-blue-500/45 animate-ping [animation-duration:1.6s]" aria-hidden="true" />
            <span className="absolute inset-0 -m-4 rounded-full bg-blue-500/30 animate-ping [animation-duration:1.6s] [animation-delay:0.8s]" aria-hidden="true" />
            <span className="absolute inset-0 -m-1.5 rounded-full bg-blue-500/20" aria-hidden="true" />
            <span className="relative block w-5 h-5 rounded-full bg-blue-600 border-[3px] border-white shadow-md" />
          </div>
        </Marker>
      )}
      {userLocation && (
        <button
          type="button"
          onClick={showMeAndStops}
          aria-label={t('Show where I am')}
          title={t('Show where I am')}
          className="absolute bottom-10 right-2.5 z-10 flex h-[29px] w-[29px] items-center justify-center rounded bg-white shadow ring-1 ring-black/10"
        >
          <LocateFixed className="h-4 w-4 text-blue-600" />
        </button>
      )}
      {farAway !== null && (
        <div className="absolute bottom-2 left-2 right-12 z-10 flex items-center gap-2 rounded-lg bg-white/95 px-3 py-2 text-xs text-gray-800 shadow">
          <span className="flex-1">{t("You're {distance} from the nearest stop", { distance: formatDistance(farAway) })}</span>
          <button type="button" onClick={() => { showMeAndStops(); setFarAway(null); }} className="shrink-0 font-semibold text-blue-700">
            {t('Show me')}
          </button>
          <button type="button" onClick={() => setFarAway(null)} aria-label={t('Close')} className="shrink-0 text-gray-400">×</button>
        </div>
      )}

      <AreaCircles
        sites={sites}
        onAreaClick={(id) => { const s = sites.find((x) => x.id === id); if (s) onSiteClick?.(s); }}
      />

      {/* Parking / EV / bike layer sits under the tour-site pins */}
      <AmenityMarkers amenities={amenities} />

      {sites.map((site) => {
        const isHovered = site.id === hoveredSiteId;
        const isSelected = selectedIds?.has(site.id) ?? false;
        const { color, background, icon: CategoryIcon } = siteMarkerStyle(site);
        const logo = isSelected ? null : getSiteLogo(site.id);

        return (
          <Marker
            key={site.id}
            {...sitePinPosition(site, orgSlug)}
            anchor="bottom"
            // Neighborhood icons stay on top of the stop pins around them
            style={site.is_area ? { zIndex: 2 } : undefined}
            onClick={(e) => {
              e.originalEvent.stopPropagation();
              onSiteClick?.(site);
            }}
          >
            <div
              className={`
                relative cursor-pointer transition-all duration-300
                ${isHovered ? 'scale-150 z-50' : 'scale-100 z-10'}
              `}
            >
              {/* Marker pin — colored and iconed by category; selected stops get a check */}
              <div
                className={`
                  flex items-center justify-center w-8 h-8 rounded-full shadow-lg border-2
                  ${isSelected ? 'border-primary ring-2 ring-white' : 'border-white'}
                `}
                style={{ background: logo ? '#FFFFFF' : background }}
              >
                {isSelected
                  ? <Check className="w-4 h-4 text-white" />
                  : logo
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={logo.src} alt={logo.alt} className="w-full h-full rounded-full object-contain p-0.5" />
                    : <CategoryIcon className="w-4 h-4 text-white" />
                }
              </div>

              {/* Label on hover */}
              {isHovered && (
                <div className="absolute left-1/2 -translate-x-1/2 -top-10 whitespace-nowrap">
                  <div className="bg-black text-white text-xs px-2 py-1 rounded shadow-lg">
                    {site.name}
                  </div>
                </div>
              )}

              {/* Pulse animation on hover */}
              {isHovered && (
                <div className="absolute inset-0 -z-10">
                  <div className="absolute inset-0 rounded-full animate-ping opacity-50" style={{ backgroundColor: color }} />
                </div>
              )}
            </div>
          </Marker>
        );
      })}
    </Map>
  );
}
