'use client';

import { useLocale } from '@/lib/i18n/client';
import { localized } from '@/lib/i18n';
import { orderStops, ROUTE_FROM_WALKER_MIN_M } from '@/lib/route-order';
import { clearArrivals, saveTour, loadTour, clearTour } from '@/lib/tour-session';
import { useEffect, useState, useMemo, useRef } from 'react';
import Image from 'next/image';
import { MapPin, Route, Check, Loader2, Navigation, Bell, BellOff, MapPinned, Car, Footprints, ArrowLeft, X } from 'lucide-react';
import Link from 'next/link';
import { NavigationHeader } from '@/components/layout/NavigationHeader';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { TourRouteMap } from '@/components/map/TourRouteMap';
import { useGeolocation } from '@/hooks/use-geolocation';
import { useProximityNotifications } from '@/hooks/use-proximity-notifications';
import { useNotificationStore } from '@/stores/notification-store';
import { useTenantOptional } from '@/lib/context/tenant-context';
import { ProximityNotificationContainer } from '@/components/pwa/ProximityNotification';
import { TourCompletePromptContainer } from '@/components/pwa/TourCompletePrompt';
import { cn, getStorageMediaUrl } from '@/lib/utils';
import { sitesForCuratedNames } from '@/lib/curated-tours';
import type { OrgCuratedTour } from '@/types';
import { siteThumbnail } from '@/lib/site-images';

interface SiteItem {
  id: string;
  name: string;
  slug: string | null;
  description: string | null;
  address: string | null;
  latitude: number;
  longitude: number;
  audio_url: string | null;
  media?: {
    id: string;
    storage_path: string;
    alt_text: string | null;
    is_primary: boolean;
  }[];
}

function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3;
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function optimizeRoute(
  sites: SiteItem[],
  userLocation?: { latitude: number; longitude: number } | null
): SiteItem[] {
  return orderStops(sites, userLocation);
}

function calculateTotalDistance(sites: SiteItem[]): number {
  let total = 0;
  for (let i = 0; i < sites.length - 1; i++) {
    total += calculateDistance(sites[i].latitude, sites[i].longitude, sites[i + 1].latitude, sites[i + 1].longitude);
  }
  return total;
}

const FEET_PER_METER = 3.28084;
const FEET_PER_MILE = 5280;

function formatDistanceImperial(meters: number): string {
  const feet = meters * FEET_PER_METER;
  if (feet < 1000) return `${Math.round(feet)} ft`;
  return `${(feet / FEET_PER_MILE).toFixed(1)} mi`;
}

function estimateWalkingTime(distanceMeters: number): string {
  const minutes = Math.round(distanceMeters / 83.33);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return `${hours} hr ${minutes % 60} min`;
}

function estimateDrivingTime(distanceMeters: number): string {
  const minutes = Math.ceil((distanceMeters * 1.3) / 670);
  if (minutes < 1) return 'Less than 1 min';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins === 0 ? `${hours}h` : `${hours}h ${mins}m`;
}

function estimateSteps(distanceMeters: number): string {
  const steps = Math.round((distanceMeters * FEET_PER_METER) / 2.5);
  if (steps < 1000) return `${steps} steps`;
  return `${(steps / 1000).toFixed(1)}k steps`;
}

interface CuratedTourClientProps {
  orgSlug: string;
  tour: OrgCuratedTour;
}

export function CuratedTourClient({ orgSlug, tour }: CuratedTourClientProps) {
  const { t, locale } = useLocale();
  const tenant = useTenantOptional();
  const primaryColor = tenant?.organization.primary_color ?? '#0B6E69';

  const [sites, setSites] = useState<SiteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [hoveredSiteId, setHoveredSiteId] = useState<string | null>(null);
  const [tourCreated, setTourCreated] = useState(false);
  const [createdRoute, setCreatedRoute] = useState<SiteItem[]>([]);
  const [showWalkingGif, setShowWalkingGif] = useState(false);
  const [gettingLocation, setGettingLocation] = useState(false);
  const [travelMode, setTravelMode] = useState<'walking' | 'driving'>('walking');
  const [mapboxRoute, setMapboxRoute] = useState<GeoJSON.Feature<GeoJSON.LineString> | null>(null);
  const [navSteps, setNavSteps] = useState<{ maneuver: { instruction: string }; distance: number }[]>([]);
  const [navLoading, setNavLoading] = useState(false);
  const [savedLocation, setSavedLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [mapboxFailed, setMapboxFailed] = useState(false);

  const { getCurrentPosition } = useGeolocation({ maximumAge: 30000 });
  const { enabled: notificationsEnabled, setEnabled: setNotificationsEnabled, triggerTourComplete } = useNotificationStore();

  const finalSiteId = createdRoute.length > 0 ? createdRoute[createdRoute.length - 1].id : undefined;

  useProximityNotifications({
    sites: createdRoute as any[],
    onAlert: (alert) => { console.log('Arrived at:', alert.siteName); },
    finalSiteId,
    // Give the arrival announcement a moment, then finish the tour
    onFinalDestinationReached: (siteName) => { setTimeout(() => triggerTourComplete(siteName), 6000); },
  });

  useEffect(() => {
    async function fetchSites() {
      try {
        const response = await fetch(`/api/locations?orgSlug=${orgSlug}`);
        if (!response.ok) throw new Error('Failed to fetch');
        setSites(await response.json());
      } catch (error) {
        console.error('Error fetching sites:', error);
      } finally {
        setLoading(false);
      }
    }
    fetchSites();
  }, [orgSlug]);

  const curatedSites = useMemo(
    () => sitesForCuratedNames(sites, tour.site_names),
    [sites, tour]
  );

  // Keep the built tour for the rest of the visit, so opening a stop's Full
  // Details and coming back doesn't lose it
  const tourKey = `wt-curated:${orgSlug}:${tour.slug}`;
  const restoredRef = useRef(false);

  // Select all curated sites once they load (or bring back the tour built earlier)
  useEffect(() => {
    if (curatedSites.length === 0) return;
    if (!restoredRef.current) {
      restoredRef.current = true;
      const saved = loadTour(tourKey);
      if (saved) {
        const byId = new globalThis.Map(sites.map((s) => [s.id, s] as const));
        const route = saved.routeIds.map((id) => byId.get(id)).filter(Boolean) as SiteItem[];
        if (route.length > 0) {
          setSelectedIds(new Set(saved.selectedIds.filter((id) => byId.has(id))));
          setCreatedRoute(route);
          setTravelMode(saved.travelMode);
          setNotificationsEnabled(true);
          setTourCreated(true);
          // Where the walker is now, for the way to the next stop
          getCurrentPosition().then(setSavedLocation).catch(() => {});
          return;
        }
      }
    }
    setSelectedIds(new Set(curatedSites.map((s) => s.id)));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [curatedSites]);

  useEffect(() => {
    if (tourCreated && createdRoute.length > 0) {
      saveTour(tourKey, { routeIds: createdRoute.map((s) => s.id), selectedIds: Array.from(selectedIds), travelMode });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tourCreated, createdRoute, selectedIds, travelMode]);

  // Auto-load Mapbox route whenever the tour is created or travel mode changes.
  useEffect(() => {
    if (!tourCreated || createdRoute.length < 2) {
      setMapboxRoute(null);
      setNavSteps([]);
      setMapboxFailed(false);
      return;
    }
    let cancelled = false;
    const load = async () => {
      setNavLoading(true);
      setMapboxFailed(false);
      try {
        const parts: string[] = [];
        // Start the line at the walker unless they're already at the first stop
        // (a rough first GPS fix there can land across the street and loop the line)
        const first = createdRoute[0];
        const fromWalker = savedLocation && (createdRoute.length < 2 ||
          calculateDistance(savedLocation.latitude, savedLocation.longitude, first.latitude, first.longitude) > ROUTE_FROM_WALKER_MIN_M);
        if (savedLocation && fromWalker) parts.push(`${savedLocation.longitude},${savedLocation.latitude}`);
        parts.push(...createdRoute.map(s => `${s.longitude},${s.latitude}`));
        const mode = travelMode === 'driving' ? 'driving' : 'walking';
        const fetchRoute = async (coords: string[]) => (await fetch(
          `https://api.mapbox.com/directions/v5/mapbox/${mode}/${coords.join(';')}?steps=true&geometries=geojson&overview=full&language=${locale === 'es' ? 'es' : 'en'}&access_token=${process.env.NEXT_PUBLIC_MAPBOX_TOKEN}`
        )).json();
        let data = await fetchRoute(parts);
        // Too far to route from where they are (another city): still draw the tour itself
        if (!data.routes?.length && fromWalker && parts.length > 2) data = await fetchRoute(parts.slice(1));
        if (cancelled) return;
        if (data.routes?.length) {
          const r = data.routes[0];
          setMapboxRoute({ type: 'Feature', geometry: r.geometry, properties: {} });
          setNavSteps(r.legs.flatMap((leg: any) => leg.steps ?? []));
        } else {
          setMapboxFailed(true);
        }
      } catch {
        if (!cancelled) setMapboxFailed(true);
      } finally {
        if (!cancelled) setNavLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [tourCreated, createdRoute, travelMode, savedLocation, locale]);

  const totalDistance = useMemo(() => calculateTotalDistance(createdRoute), [createdRoute]);

  const googleMapsUrl = useMemo(() => {
    if (createdRoute.length === 0) return '';
    const mode = travelMode === 'driving' ? 'driving' : 'walking';
    if (createdRoute.length === 1) {
      const d = createdRoute[0];
      return `https://www.google.com/maps/dir/?api=1&destination=${d.latitude},${d.longitude}&travelmode=${mode}`;
    }
    const dest = createdRoute[createdRoute.length - 1];
    const wps = createdRoute.slice(0, -1).map(s => `${s.latitude},${s.longitude}`).join('|');
    return `https://www.google.com/maps/dir/?api=1&destination=${dest.latitude},${dest.longitude}&waypoints=${encodeURIComponent(wps)}&travelmode=${mode}`;
  }, [createdRoute, travelMode]);

  const toggleSite = (siteId: string) => {
    setSelectedIds((prev) => {
      const newSet = new Set(prev);
      newSet.has(siteId) ? newSet.delete(siteId) : newSet.add(siteId);
      return newSet;
    });
    if (tourCreated) { setTourCreated(false); clearTour(tourKey); setCreatedRoute([]); }
  };

  const selectAll = () => setSelectedIds(new Set(curatedSites.map((s) => s.id)));
  const clearAll = () => { setSelectedIds(new Set()); setTourCreated(false); clearTour(tourKey); setCreatedRoute([]); setMapboxFailed(false); };

  const createTour = async () => {
    clearArrivals();
    setGettingLocation(true);
    try {
      const location = await getCurrentPosition();
      setSavedLocation(location);
      setCreatedRoute(optimizeRoute(sites.filter((s) => selectedIds.has(s.id)), location));
      setNotificationsEnabled(true);
    } catch {
      // Precise GPS didn't answer in time: take a quicker, rougher fix so the
      // route still starts at the stop nearest the walker
      const rough = await new Promise<{ latitude: number; longitude: number } | null>((resolve) => {
        if (!navigator.geolocation) return resolve(null);
        navigator.geolocation.getCurrentPosition(
          (p) => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude }),
          () => resolve(null),
          { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
        );
      });
      if (rough) setSavedLocation(rough);
      setCreatedRoute(optimizeRoute(sites.filter((s) => selectedIds.has(s.id)), rough ?? savedLocation));
    } finally {
      setGettingLocation(false);
      setTourCreated(true);
      setShowWalkingGif(true);
      setTimeout(() => setShowWalkingGif(false), 3000);
    }
  };


  const getImageUrl = getStorageMediaUrl;

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-black">
        <NavigationHeader transparent orgSlug={orgSlug} />
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-white" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <NavigationHeader orgSlug={orgSlug} />

      <header className="text-white py-8" style={{ backgroundColor: primaryColor }}>
        <div className="container mx-auto px-4">
          <Link
            href={`/t/${orgSlug}/curated-tours`}
            className="inline-flex items-center gap-1 text-sm opacity-80 hover:opacity-100 mb-3"
          >
            <ArrowLeft className="w-4 h-4" />
            {t('All Curated Tours')}
          </Link>
          <h1 className="text-3xl md:text-4xl font-bold mb-2">{localized(tour, 'name', locale)}</h1>
          <p className="opacity-90 max-w-2xl">{localized(tour, 'description', locale) || localized(tour, 'tagline', locale)}</p>
        </div>
      </header>

      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="grid lg:grid-cols-2 gap-8">
          {/* Site Selection */}
          <div className="space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="text-xl font-semibold text-gray-900">
                {t('Select Locations ({n} of {total} selected)', { n: selectedIds.size, total: curatedSites.length })}
              </h2>
              <div className="flex gap-2 flex-wrap">
                <Button variant="outline" size="sm" onClick={selectAll}>{t('Select All')}</Button>
                <Button variant="outline" size="sm" onClick={clearAll}>{t('Clear')}</Button>
              </div>
            </div>

            <div className="space-y-3">
              {curatedSites.map((site) => {
                const primaryImage = siteThumbnail(site);
                const isSelected = selectedIds.has(site.id);
                return (
                  <div
                    key={site.id}
                    onClick={() => toggleSite(site.id)}
                    onMouseEnter={() => setHoveredSiteId(site.id)}
                    onMouseLeave={() => setHoveredSiteId(null)}
                    className={`bg-white rounded-lg shadow-sm border-2 transition-all duration-200 overflow-hidden cursor-pointer ${
                      isSelected ? 'shadow-lg' : 'border-transparent hover:border-gray-300'
                    }`}
                    style={isSelected ? { borderColor: primaryColor } : {}}
                  >
                    <div className="flex items-center">
                      <div className="pl-4 pr-2" onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={() => toggleSite(site.id)}
                        />
                      </div>
                      <div className="w-20 h-20 flex-shrink-0 relative bg-gray-100">
                        {primaryImage ? (
                          <Image
                            src={getImageUrl(primaryImage.storage_path)}
                            alt={primaryImage.alt_text || site.name}
                            fill
                            className="object-cover"
                            sizes="80px"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <MapPin className="w-6 h-6 text-gray-300" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 p-3">
                        <h3 className="font-semibold text-gray-900 text-sm">{site.name}</h3>
                        {site.address && (
                          <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3 h-3" />
                            {site.address}
                          </p>
                        )}
                      </div>
                      {isSelected && (
                        <div className="pr-4">
                          <div className="w-6 h-6 rounded-full flex items-center justify-center" style={{ backgroundColor: primaryColor }}>
                            <Check className="w-4 h-4 text-white" />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Map & Route */}
          <div className="lg:sticky lg:top-20 lg:h-[calc(100vh-160px)] space-y-4">
            {selectedIds.size === 0 ? (
              <div className="bg-white rounded-lg shadow-lg p-8 h-full min-h-[400px] flex flex-col items-center justify-center text-center">
                <Route className="w-16 h-16 text-gray-300 mb-4" />
                <h3 className="text-xl font-semibold text-gray-700 mb-2">{t('No Sites Selected')}</h3>
                <p className="text-gray-500">{t('Select sites from the list to build your route.')}</p>
              </div>
            ) : !tourCreated ? (
              <div className="bg-white rounded-lg shadow-lg p-8 h-full min-h-[400px] flex flex-col items-center justify-center text-center">
                <Route className="w-16 h-16 mb-4" style={{ color: primaryColor }} />
                <h3 className="text-xl font-semibold text-gray-700 mb-2">
                  {selectedIds.size === 1 ? t('1 Site Selected') : t('{n} Sites Selected', { n: selectedIds.size })}
                </h3>
                <p className="text-gray-500 mb-4">{t('Ready to create your optimized route?')}</p>
                <p className="text-xs text-gray-400 mb-6 flex items-center gap-1">
                  <MapPinned className="w-4 h-4" />
                  {t('Uses your GPS to find the best starting point')}
                </p>
                <Button
                  size="lg"
                  onClick={createTour}
                  disabled={gettingLocation}
                  className="text-white gap-2"
                  style={{ backgroundColor: primaryColor }}
                >
                  {gettingLocation ? (
                    <><Loader2 className="w-5 h-5 animate-spin" />{t('Getting your location...')}</>
                  ) : (
                    <><Navigation className="w-5 h-5" />{t('Create Tour')}</>
                  )}
                </Button>
              </div>
            ) : (
              <>
                {/* Route Summary */}
                <div className="bg-white rounded-lg shadow-lg p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                      <Navigation className="w-5 h-5" style={{ color: primaryColor }} />
                      {t('Your Optimized Route')}
                    </h3>
                    <Button variant="outline" size="sm" onClick={() => { setTourCreated(false); clearTour(tourKey); setCreatedRoute([]); setMapboxRoute(null); setNavSteps([]); }}>
                      {t('Edit Selection')}
                    </Button>
                  </div>
                  <div className="flex items-center gap-4 text-sm flex-wrap">
                    <div><span className="text-blue-600 font-medium">{t('Stops:')}</span> <span className="font-semibold">{createdRoute.length}</span></div>
                    <div><span className="text-blue-600 font-medium">{t('Distance:')}</span> <span className="font-semibold">{formatDistanceImperial(totalDistance)}</span></div>
                    {travelMode === 'walking' ? (
                      <>
                        <div><span className="text-blue-600 font-medium">{t('Walk:')}</span> <span className="font-semibold">{estimateWalkingTime(totalDistance)}</span></div>
                        <div><span className="text-blue-600 font-medium">{t('Steps:')}</span> <span className="font-semibold">{estimateSteps(totalDistance).replace('steps', t('steps'))}</span></div>
                      </>
                    ) : (
                      <div><span className="text-blue-600 font-medium">{t('Drive:')}</span> <span className="font-semibold">{estimateDrivingTime(totalDistance).replace('Less than 1 min', t('Less than 1 min'))}</span></div>
                    )}
                  </div>

                  {/* Route Order */}
                  <div className="mt-4 space-y-2">
                    <p className="text-xs text-blue-600 font-medium uppercase tracking-wide">{t('Route Order')}</p>
                    <div className="flex flex-wrap gap-2">
                      {createdRoute.map((site, index) => (
                        <div key={site.id} className="inline-flex items-center gap-1 bg-gray-100 rounded-full px-3 py-1 text-sm">
                          <span className="w-5 h-5 rounded-full text-white text-xs flex items-center justify-center" style={{ backgroundColor: primaryColor }}>
                            {index + 1}
                          </span>
                          <span className="max-w-[120px] truncate">{site.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Arrival Notifications Toggle */}
                  <div className="mt-4 pt-4 border-t">
                    <button
                      onClick={() => setNotificationsEnabled(!notificationsEnabled)}
                      className="flex items-center gap-2 text-sm w-full"
                    >
                      {notificationsEnabled
                        ? <Bell className="w-4 h-4" style={{ color: primaryColor }} />
                        : <BellOff className="w-4 h-4 text-gray-400" />}
                      <span className={notificationsEnabled ? 'font-medium' : 'text-gray-500'} style={notificationsEnabled ? { color: primaryColor } : {}}>
                        {notificationsEnabled ? t('Arrival alerts ON') : t('Arrival alerts OFF')}
                      </span>
                      <span className="text-xs text-gray-400 ml-auto">
                        {notificationsEnabled ? t('Notifies when you reach each site') : t('Tap to enable')}
                      </span>
                    </button>
                  </div>

                  {/* Start Navigation */}
                  <div className="mt-4 pt-4 border-t space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-blue-600 font-medium">{t('Travel mode:')}</span>
                      <div className="flex rounded-md border bg-gray-100 p-0.5 gap-0.5">
                        <button
                          onClick={() => setTravelMode('walking')}
                          className={cn(
                            'flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors',
                            travelMode === 'walking' ? 'bg-white shadow text-gray-900' : 'text-gray-500'
                          )}
                        >
                          <Footprints className="w-3 h-3" /> {t('Walk')}
                        </button>
                        <button
                          onClick={() => setTravelMode('driving')}
                          className={cn(
                            'flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors',
                            travelMode === 'driving' ? 'bg-white shadow text-gray-900' : 'text-gray-500'
                          )}
                        >
                          <Car className="w-3 h-3" /> {t('Drive')}
                        </button>
                      </div>
                    </div>
                    {navLoading && (
                      <div className="flex items-center gap-2 text-xs text-gray-500">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        {t('Loading route on map…')}
                      </div>
                    )}
                    {mapboxRoute && !navLoading && (
                      <p className="text-xs font-medium" style={{ color: primaryColor }}>{t('Route loaded — see map below')}</p>
                    )}
                  </div>
                </div>

                {/* Walking GIF */}
                {showWalkingGif && (
                  <div className="flex justify-center py-2">
                    <iframe
                      src="https://tenor.com/embed/19530863"
                      width="200"
                      height="150"
                      frameBorder="0"
                      allowFullScreen
                    />
                  </div>
                )}

                {/* Turn-by-turn steps */}
                {navSteps.length > 0 && (
                  <div className="bg-white rounded-lg shadow-lg overflow-hidden">
                    <div className="px-4 py-2 border-b flex items-center justify-between">
                      <span className="text-sm font-semibold text-gray-700">{t('Turn-by-turn directions')}</span>
                    </div>
                    <div className="max-h-52 overflow-y-auto divide-y divide-border text-sm">
                      {navSteps.map((step, i) => (
                        <div key={i} className="flex items-start gap-3 px-4 py-2.5">
                          <span className="w-5 h-5 flex-shrink-0 rounded-full bg-primary/10 text-primary text-xs flex items-center justify-center font-semibold mt-0.5">
                            {i + 1}
                          </span>
                          <div className="flex-1 min-w-0">
                            <p className="leading-snug">{step.maneuver.instruction}</p>
                            {step.distance > 0 && (
                              <p className="text-xs text-muted-foreground mt-0.5">
                                {step.distance < 160 ? `${Math.round(step.distance * 3.281)} ft` : `${(step.distance / 1609.34).toFixed(1)} mi`}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Map */}
                <div className="bg-white rounded-lg shadow-lg overflow-hidden h-[400px] lg:h-[calc(100vh-380px)]">
                  <TourRouteMap
                    key={createdRoute.map((s) => s.id).join('-')}
                    sites={createdRoute}
                    hoveredSiteId={hoveredSiteId}
                    routeFeature={mapboxRoute}
                  />
                </div>
              </>
            )}
          </div>
        </div>
      </main>

      <Footer />

      <ProximityNotificationContainer />
      <TourCompletePromptContainer />
    </div>
  );
}
