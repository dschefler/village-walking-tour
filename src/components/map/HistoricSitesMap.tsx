'use client';

import { useRef, useCallback, useEffect, useState } from 'react';
import Map, { Marker, NavigationControl, type MapRef } from 'react-map-gl';
import { Check } from 'lucide-react';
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
