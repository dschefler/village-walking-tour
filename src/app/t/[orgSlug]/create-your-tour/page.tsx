'use client';

import { useLocale } from '@/lib/i18n/client';
import { localized } from '@/lib/i18n';
import { orderStops, ROUTE_FROM_WALKER_MIN_M } from '@/lib/route-order';
import { saveTour, loadTour, clearTour, clearArrivals, arrivedIds, nextUnvisited } from '@/lib/tour-session';
import { useEffect, useState, useMemo, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { MapPin, Route, Check, Loader2, Navigation, Bell, BellOff, MapPinned, Car, Footprints, X, Map, List, Bookmark, Volume2, VolumeX, ChevronRight } from 'lucide-react';
import { warmUpSpeech, setSpeechMuted, isSpeechMuted, speak } from '@/lib/speech';
import { NavigationHeader } from '@/components/layout/NavigationHeader';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { TourRouteMap } from '@/components/map/TourRouteMap';
import { useGeolocation } from '@/hooks/use-geolocation';
import { useProximityNotifications } from '@/hooks/use-proximity-notifications';
import { useNotificationStore } from '@/stores/notification-store';
import { useTourBuilderStore } from '@/stores/tour-builder-store';
import { useTenantOptional } from '@/lib/context/tenant-context';
import { ProximityNotification } from '@/components/pwa/ProximityNotification';
import type { ProximityAlert } from '@/types';
import { TourCompletePromptContainer } from '@/components/pwa/TourCompletePrompt';
import { cn, getStorageMediaUrl } from '@/lib/utils';
import { siteThumbnail } from '@/lib/site-images';
import { track } from '@/lib/analytics';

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

interface NavStep {
  maneuver: {
    instruction: string;
    location?: [number, number];
    type?: string;
    modifier?: string;
  };
  distance: number;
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

/** Beyond this the visitor isn't walking from where they are (about 2 miles) */
const MAX_APPROACH_METERS = 3200;

function TourNotificationContainer({
  createdRoute,
  userLocation,
  onNextStop,
}: {
  createdRoute: SiteItem[];
  userLocation: { latitude: number; longitude: number } | null;
  onNextStop?: () => void;
}) {
  const { recentAlerts, enabled, triggerTourComplete } = useNotificationStore();
  const [currentAlert, setCurrentAlert] = useState<ProximityAlert | null>(null);

  const finalSiteId = createdRoute.length > 0 ? createdRoute[createdRoute.length - 1].id : undefined;

  useEffect(() => {
    if (enabled && recentAlerts.length > 0) {
      setCurrentAlert(recentAlerts[0]);
    }
  }, [recentAlerts, enabled]);

  if (!currentAlert || createdRoute.length === 0) return null;

  // Next = the next stop not visited yet, in route order (stops can be
  // reached out of order, and the last stop in the list isn't always last)
  const arrived = arrivedIds(createdRoute.map((s) => s.id));
  arrived.add(currentAlert.siteId);
  const nextSite = nextUnvisited(createdRoute, arrived, currentAlert.siteId);
  const nextDist =
    nextSite && userLocation
      ? calculateDistance(userLocation.latitude, userLocation.longitude, nextSite.latitude, nextSite.longitude)
      : null;
  // Finished: the hook says this arrival ends the tour, or every stop has been reached
  const isFinalStop =
    (!!finalSiteId && currentAlert.siteId === finalSiteId && currentAlert.isFinal !== false) || !nextSite;

  const handleDismiss = () => {
    setCurrentAlert(null);
    if (isFinalStop) triggerTourComplete(currentAlert.siteName);
  };

  return (
    <ProximityNotification
      alert={currentAlert}
      onDismiss={handleDismiss}
      nextStop={nextSite && !isFinalStop ? { name: nextSite.name, distanceMeters: nextDist ?? 0 } : undefined}
      isFinalStop={isFinalStop}
      onNextStop={onNextStop}
    />
  );
}

export default function TenantCreateYourTourPage() {
  const { t, locale } = useLocale();
  const params = useParams();
  const orgSlug = params.orgSlug as string;
  const tenant = useTenantOptional();
  const primaryColor = tenant?.organization.primary_color ?? '#0B6E69';

  const [sites, setSites] = useState<SiteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [hoveredSiteId, setHoveredSiteId] = useState<string | null>(null);
  const [tourCreated, setTourCreated] = useState(false);
  const [createdRoute, setCreatedRoute] = useState<SiteItem[]>([]);
  const [showWalkingGif, setShowWalkingGif] = useState(false);
  const [travelMode, setTravelMode] = useState<'walking' | 'driving'>('walking');
  const [mapboxRoute, setMapboxRoute] = useState<GeoJSON.Feature<GeoJSON.LineString> | null>(null);
  const [navSteps, setNavSteps] = useState<NavStep[]>([]);
  const [navLoading, setNavLoading] = useState(false);
  const [savedLocation, setSavedLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [mapboxFailed, setMapboxFailed] = useState(false);
  const [followMode, setFollowMode] = useState(false);

  const { startTracking, userLocation, heading } = useGeolocation({ maximumAge: 0, enableHighAccuracy: true });
  const { enabled: notificationsEnabled, setEnabled: setNotificationsEnabled, radiusMeters: notificationRadius } = useNotificationStore();
  const { pendingIds, clear: clearPending } = useTourBuilderStore();

  const prevStepRef = useRef(-1);
  const [isMuted, setMutedState] = useState(() => {
    if (typeof window === 'undefined') return false;
    return isSpeechMuted();
  });

  const finalSiteId = createdRoute.length > 0 ? createdRoute[createdRoute.length - 1].id : undefined;

  useProximityNotifications({
    sites: createdRoute as any[],
    onAlert: (alert) => { console.log('Arrived at:', alert.siteName); },
    finalSiteId,
    onFinalDestinationReached: (siteName) => { console.log('Tour complete! Final destination:', siteName); },
    externalUserLocation: userLocation,
  });

  const routeSectionRef = useRef<HTMLDivElement>(null);

  // Capture first GPS fix after tour creation as Mapbox route starting point
  const savedLocationRef = useRef(false);
  const keepOrderRef = useRef(false);
  useEffect(() => {
    if (!tourCreated || !userLocation || savedLocationRef.current) return;
    savedLocationRef.current = true;
    setSavedLocation(userLocation);
    // The route was laid out before GPS answered; now that we know where the
    // walker is, start it at the stop nearest to them (not for a tour brought
    // back from earlier in the visit, which keeps its order)
    if (keepOrderRef.current) { keepOrderRef.current = false; return; }
    setCreatedRoute((route) => (route.length > 1 ? optimizeRoute(route, userLocation) : route));
  }, [tourCreated, userLocation]);

  // Until the first stop is reached, keep the way there drawn from where the
  // walker is now (redrawn every ~200 ft they move)
  useEffect(() => {
    if (!tourCreated || !userLocation || !savedLocation || createdRoute.length === 0) return;
    if (arrivedIds(createdRoute.map((s) => s.id)).size > 0) return;
    const moved = calculateDistance(userLocation.latitude, userLocation.longitude, savedLocation.latitude, savedLocation.longitude);
    if (moved > 60) setSavedLocation(userLocation);
  }, [tourCreated, userLocation, savedLocation, createdRoute]);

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

  // Walk from where the visitor started to the first stop, once GPS has them.
  // Left out of the totals when they're far away (not walking there).
  const approachMeters = useMemo(() => {
    if (!savedLocation || createdRoute.length === 0) return null;
    const first = createdRoute[0];
    return calculateDistance(savedLocation.latitude, savedLocation.longitude, first.latitude, first.longitude);
  }, [savedLocation, createdRoute]);
  const approachCounted = approachMeters !== null && approachMeters <= MAX_APPROACH_METERS;
  const totalDistance = useMemo(
    () => calculateTotalDistance(createdRoute) + (approachCounted ? approachMeters! : 0),
    [createdRoute, approachCounted, approachMeters],
  );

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

  // The stop to head for: the next one not visited yet after the last arrival
  // (before any arrival, the route's first stop, which is nearest the walker)
  const { recentAlerts } = useNotificationStore();
  const nextStop = useMemo(() => {
    if (!userLocation || createdRoute.length === 0) return null;
    const arrived = arrivedIds(createdRoute.map((s) => s.id));
    const lastId = recentAlerts.find((a) => createdRoute.some((s) => s.id === a.siteId))?.siteId ?? null;
    const site = (lastId ? nextUnvisited(createdRoute, arrived, lastId) : null)
      ?? createdRoute.find((s) => !arrived.has(s.id)) ?? createdRoute[createdRoute.length - 1];
    const d = calculateDistance(userLocation.latitude, userLocation.longitude, site.latitude, site.longitude);
    return { site, distanceMeters: d, index: createdRoute.indexOf(site) };
  }, [userLocation, createdRoute, recentAlerts]);

  const activeStepIndex = useMemo(() => {
    if (!userLocation || navSteps.length === 0) return 0;
    let closest = 0;
    let minDist = Infinity;
    navSteps.forEach((step, i) => {
      const loc = step.maneuver.location;
      if (!loc) return;
      const dist = calculateDistance(userLocation.latitude, userLocation.longitude, loc[1], loc[0]);
      if (dist < minDist) { minDist = dist; closest = i; }
    });
    return closest;
  }, [userLocation, navSteps]);

  // Speak turn-by-turn directions when active step changes
  useEffect(() => {
    if (!tourCreated || travelMode !== 'walking' || navSteps.length === 0 || !userLocation) return;
    if (activeStepIndex === prevStepRef.current) return;
    prevStepRef.current = activeStepIndex;
    if (activeStepIndex === 0) return;
    const step = navSteps[activeStepIndex];
    const type = step?.maneuver?.type;
    if (type === 'arrive' || type === 'depart') return;
    if (typeof window !== 'undefined' && window.speechSynthesis?.speaking) return;
    speak(step.maneuver.instruction);
  }, [activeStepIndex, tourCreated, travelMode, navSteps, userLocation]);

  const toggleSite = (siteId: string) => {
    setSelectedIds((prev) => {
      const newSet = new Set(prev);
      newSet.has(siteId) ? newSet.delete(siteId) : newSet.add(siteId);
      return newSet;
    });
    if (tourCreated) { setTourCreated(false); clearTour(tourKey); setCreatedRoute([]); }
  };

  const selectAll = () => setSelectedIds(new Set(sites.map((s) => s.id)));
  const clearAll = () => {
    setSelectedIds(new Set());
    setTourCreated(false); clearTour(tourKey);
    setCreatedRoute([]);
    setMapboxRoute(null);
    setNavSteps([]);
    setMapboxFailed(false);
    setSavedLocation(null);
    savedLocationRef.current = false;
  };

  // Auto-load Mapbox route whenever the tour is created or travel mode changes.
  useEffect(() => {
    // One stop still gets a route when we know where the visitor is starting from
    if (!tourCreated || createdRoute.length === 0 || (createdRoute.length < 2 && !savedLocation)) {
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

  const createTour = (ids: Set<string> = selectedIds) => {
    clearArrivals();
    warmUpSpeech(); // Unlock iOS audio session on user gesture before GPS starts
    track('tour_created', { stops: ids.size, site_ids: Array.from(ids) });
    // Create tour immediately — GPS tracking starts in the background
    // GPS may already be running (a route built earlier on this visit): use
    // where the walker is now, so the stop beside them comes first
    const here = userLocation;
    setCreatedRoute(optimizeRoute(sites.filter((s) => ids.has(s.id)), here));
    if (here) setSavedLocation(here);
    setNotificationsEnabled(true);
    setFollowMode(true);
    setTourCreated(true);
    setShowWalkingGif(true);
    setTimeout(() => setShowWalkingGif(false), 3000);
    savedLocationRef.current = !!here;
    startTracking();
    setTimeout(() => {
      routeSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 150);
  };

  // Sites picked with "Add to Tour" on All Sites arrive here already chosen —
  // select them and build the route straight away.
  // Keep the built tour for the rest of the visit, so opening a stop's Full
  // Details (or any other page) and coming back doesn't lose it
  const tourKey = `wt-tour:${orgSlug}`;
  const restoredRef = useRef(false);
  useEffect(() => {
    if (restoredRef.current || sites.length === 0) return;
    restoredRef.current = true;
    if (pendingIds.length > 0) return; // a fresh "Add to Tour" pick wins
    const saved = loadTour(tourKey);
    if (!saved) return;
    const byId = new globalThis.Map(sites.map((s) => [s.id, s] as const));
    const route = saved.routeIds.map((id) => byId.get(id)).filter(Boolean) as SiteItem[];
    if (route.length === 0) return;
    setSelectedIds(new Set(saved.selectedIds.filter((id) => byId.has(id))));
    setCreatedRoute(route);
    setTravelMode(saved.travelMode);
    setNotificationsEnabled(true);
    setFollowMode(true);
    setTourCreated(true);
    keepOrderRef.current = true; // keep the walker's route order as it was
    savedLocationRef.current = false; // but learn where they are, for the way to the next stop
    startTracking();
    // Back from a stop's page: land on the map and route, not the top of the list
    setTimeout(() => routeSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 400);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sites]);
  useEffect(() => {
    if (!restoredRef.current) return;
    if (tourCreated && createdRoute.length > 0) {
      saveTour(tourKey, { routeIds: createdRoute.map((s) => s.id), selectedIds: Array.from(selectedIds), travelMode });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tourCreated, createdRoute, selectedIds, travelMode]);

  useEffect(() => {
    if (sites.length === 0 || pendingIds.length === 0) return;
    const valid = new Set(pendingIds.filter((id) => sites.some((s) => s.id === id)));
    clearPending();
    if (valid.size === 0) return;
    setSelectedIds(valid);
    createTour(valid);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sites]);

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
          <h1 className="text-3xl md:text-4xl font-bold mb-2 flex items-center gap-3">
            <Route className="w-8 h-8" />
            {t('Create Your Tour')}
          </h1>
          <p className="opacity-90">
            {t('Select the sites you want to visit. Choose Walk for nearby stops or Drive for sites further afield — we\'ll build an optimized route either way.')}
          </p>
        </div>
      </header>

      <main className="flex-1 container mx-auto px-4 py-8">
        {/* Browse mode selector */}
        <div className="grid grid-cols-3 gap-3 mb-6">
          <div
            className="flex flex-col items-center gap-2 p-4 rounded-xl border-2 shadow-sm text-center text-white"
            style={{ backgroundColor: primaryColor, borderColor: primaryColor }}
          >
            <List className="w-6 h-6" />
            <span className="text-xs font-semibold">{t('Select Sites')}</span>
          </div>
          <Link
            href={`/t/${orgSlug}/historic-sites`}
            className="flex flex-col items-center gap-2 p-4 bg-white rounded-xl border-2 border-transparent shadow-sm hover:shadow-md transition-all text-center"
          >
            <Map className="w-6 h-6" style={{ color: primaryColor }} />
            <span className="text-xs font-semibold text-gray-700">{t('View by Map')}</span>
          </Link>
          <Link
            href={`/t/${orgSlug}/curated-tours`}
            className="flex flex-col items-center gap-2 p-4 bg-white rounded-xl border-2 border-transparent shadow-sm hover:shadow-md transition-all text-center"
          >
            <Bookmark className="w-6 h-6" style={{ color: primaryColor }} />
            <span className="text-xs font-semibold text-gray-700">{t('Curated Tours')}</span>
          </Link>
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
          {/* Site Selection */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold text-gray-900">
                {t('Select Sites ({n} of {total} selected)', { n: selectedIds.size, total: sites.length })}
              </h2>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={selectAll}>{t('Select All')}</Button>
                <Button variant="outline" size="sm" onClick={clearAll}>{t('Clear')}</Button>
              </div>
            </div>

            <div className="space-y-3">
              {sites.map((site) => {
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
          <div ref={routeSectionRef} className="lg:sticky lg:top-20 lg:h-[calc(100vh-160px)] space-y-4">
            {selectedIds.size === 0 ? (
              <div className="bg-white rounded-lg shadow-lg p-8 h-full min-h-[400px] flex flex-col items-center justify-center text-center">
                <Route className="w-16 h-16 text-gray-300 mb-4" />
                <h3 className="text-xl font-semibold text-gray-700 mb-2">{t('No Sites Selected')}</h3>
                <p className="text-gray-500">
                  {t('Select sites from the list to create your personalized walking tour.')}
                </p>
              </div>
            ) : !tourCreated ? (
              <div className="bg-white rounded-lg shadow-lg p-8 h-full min-h-[400px] flex flex-col items-center justify-center text-center">
                <Route className="w-16 h-16 mb-4" style={{ color: primaryColor }} />
                <h3 className="text-xl font-semibold text-gray-700 mb-2">
                  {selectedIds.size === 1 ? t('1 Site Selected') : t('{n} Sites Selected', { n: selectedIds.size })}
                </h3>
                <p className="text-gray-500 mb-4">{t('Ready to create your optimized walking tour?')}</p>
                <p className="text-xs text-gray-400 mb-6 flex items-center gap-1">
                  <MapPinned className="w-4 h-4" />
                  {t('GPS will track your position as you walk')}
                </p>
                <Button
                  size="lg"
                  onClick={() => createTour()}
                  className="text-white gap-2"
                  style={{ backgroundColor: primaryColor }}
                >
                  <Navigation className="w-5 h-5" />
                  {t('Start Walking')}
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

                  {/* What the totals cover: the walk from you to stop 1 is included once GPS has you */}
                  {approachMeters !== null ? (
                    approachCounted ? (
                      <p className="mt-1 text-xs text-gray-500">
                        {t('Includes {distance} from your location to the first stop.', { distance: formatDistanceImperial(approachMeters) })}
                      </p>
                    ) : (
                      <p className="mt-1 text-xs text-gray-500">
                        {t("You're {distance} from the first stop. Totals are for the walk between stops.", { distance: formatDistanceImperial(approachMeters) })}
                      </p>
                    )
                  ) : (
                    <p className="mt-1 text-xs text-gray-500">
                      {createdRoute.length === 1
                        ? t('Finding your location to measure the walk to this stop…')
                        : t('Walk between stops. The distance from you to the first stop is added once your location is found.')}
                    </p>
                  )}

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

                  {/* GPS status */}
                  {userLocation ? (
                    <p className="mt-3 text-xs text-green-600 flex items-center gap-1">
                      <MapPinned className="w-3 h-3" />
                      {t('GPS active — map is following you')}
                    </p>
                  ) : (
                    <p className="mt-3 text-xs text-amber-600 flex items-center gap-1">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      {t('Locating you…')}
                    </p>
                  )}

                  {/* Arrival Notifications & Voice Toggles */}
                  <div className="mt-4 pt-4 border-t space-y-2">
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
                    <button
                      onClick={() => {
                        const next = !isMuted;
                        setSpeechMuted(next);
                        setMutedState(next);
                        if (!next) speak(t('Voice is on. You will hear announcements as you walk.'));
                      }}
                      className="flex items-center gap-2 text-sm w-full"
                    >
                      {isMuted
                        ? <VolumeX className="w-4 h-4 text-gray-400" />
                        : <Volume2 className="w-4 h-4" style={{ color: primaryColor }} />}
                      <span className={isMuted ? 'text-gray-500' : 'font-medium'} style={isMuted ? {} : { color: primaryColor }}>
                        {isMuted ? t('Voice OFF') : t('Voice ON')}
                      </span>
                      <span className="text-xs text-gray-400 ml-auto">
                        {isMuted ? t('Tap to enable voice') : t('Arrivals & directions spoken aloud')}
                      </span>
                    </button>
                  </div>

                  {/* Travel mode + directions */}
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
                        {t('Loading route…')}
                      </div>
                    )}
                    {travelMode !== 'driving' && (
                      <>
                        {mapboxRoute && !navLoading && (
                          <p className="text-xs text-green-600 flex items-center gap-1">
                            <Navigation className="w-3 h-3" />
                            {userLocation ? t('GPS active — map is following you') : t('Route loaded — see map below')}
                          </p>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Walking GIF — shows for 3 seconds after tour is created */}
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

                {/* Walking: nearest stop indicator */}
                {travelMode === 'walking' && nextStop && (
                  <div className="bg-gray-900 text-white rounded-xl p-4 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0" style={{ backgroundColor: primaryColor }}>
                      {nextStop.index + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-gray-400 uppercase tracking-wide">{t('Next stop')}</p>
                      <p className="font-semibold text-sm leading-snug mt-0.5">{nextStop.site.name}</p>
                      <p className="text-blue-400 text-sm mt-0.5">
                        {/* Within arrival range GPS can't do better than this, so don't show a jittery "40 ft" */}
                        {nextStop.distanceMeters <= notificationRadius ? t("You're here") : t('{distance} away', { distance: formatDistanceImperial(nextStop.distanceMeters) })}
                      </p>
                    </div>
                    <span className="text-xs text-gray-500 flex-shrink-0">{nextStop.index + 1}/{createdRoute.length}</span>
                  </div>
                )}

                {/* Map with GPS follow (walking) or overview (driving) */}
                <div className="relative bg-white rounded-lg shadow-lg overflow-hidden h-[450px] lg:h-[calc(100vh-320px)]">
                  <TourRouteMap
                    key={createdRoute.map((s) => s.id).join('-')}
                    sites={createdRoute}
                    hoveredSiteId={hoveredSiteId}
                    routeFeature={mapboxRoute}
                    userLocation={userLocation}
                    heading={heading}
                    followUser={travelMode === 'walking' && followMode}
                    onMapInteract={() => setFollowMode(false)}
                  />
                  {travelMode === 'walking' && !followMode && userLocation && (
                    <button
                      onClick={() => setFollowMode(true)}
                      className="absolute bottom-10 right-3 z-10 bg-white rounded-full shadow-lg p-2.5 border border-gray-200 hover:bg-gray-50"
                      title="Center on my location"
                    >
                      <Navigation className="w-4 h-4 text-blue-600" />
                    </button>
                  )}
                </div>

                {/* Walking: collapsible full directions list */}
                {travelMode === 'walking' && navSteps.length > 0 && (
                  <details className="bg-white rounded-lg shadow-lg overflow-hidden">
                    <summary className="px-4 py-3 flex items-center justify-between cursor-pointer select-none">
                      <span className="text-sm font-semibold text-gray-700">{t('All directions ({n} steps)', { n: navSteps.length })}</span>
                    </summary>
                    <div className="max-h-52 overflow-y-auto divide-y divide-border text-sm border-t">
                      {navSteps.map((step, i) => (
                        <div key={i} className={`flex items-start gap-3 px-4 py-2.5 ${i === activeStepIndex && userLocation ? 'bg-blue-50' : ''}`}>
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
                  </details>
                )}
              </>
            )}
          </div>
        </div>
      </main>

      <Footer />

      {/* Mobile FAB — visible only when sites selected but tour not yet started */}
      {!tourCreated && selectedIds.size > 0 && (
        <div className="fixed bottom-4 left-4 right-4 z-40 lg:hidden">
          <button
            onClick={() => createTour()}
            className="w-full flex items-center justify-center gap-2 text-white rounded-xl py-4 text-base font-semibold shadow-2xl"
            style={{ backgroundColor: primaryColor }}
          >
            <Navigation className="w-5 h-5" />
            Start Walking · {selectedIds.size} site{selectedIds.size !== 1 ? 's' : ''}
          </button>
        </div>
      )}

      <TourNotificationContainer
        createdRoute={createdRoute}
        userLocation={userLocation}
        onNextStop={() => {
          setFollowMode(true);
          routeSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }}
      />
      <TourCompletePromptContainer />
    </div>
  );
}
