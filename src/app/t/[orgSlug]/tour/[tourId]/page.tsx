'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {
  List,
  Map as MapIcon,
  Check,
  ChevronRight,
  Share2,
  Navigation,
  X,
  MessageSquare,
  Car,
  Footprints,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { TourMap } from '@/components/map/TourMap';
import { AudioPlayer, MiniAudioPlayer } from '@/components/audio/AudioPlayer';
import { ImageGallery } from '@/components/gallery/ImageGallery';
import { SyncButton } from '@/components/pwa/OfflineIndicator';
import { StampCard } from '@/components/tour/StampCard';
import { StampEarnedOverlay } from '@/components/tour/StampEarnedOverlay';
import { plainText } from '@/lib/rich-text';
import { stampsEnabled, hasCompletionPage, funFactsEnabled } from '@/lib/tenant-features';
import { TourCompleteOverlay } from '@/components/tour/TourCompleteOverlay';
import { DidYouKnowPopup } from '@/components/tour/DidYouKnowPopup';
import { FeedbackModal } from '@/components/tour/FeedbackModal';
import { useTenantOptional } from '@/lib/context/tenant-context';
import { useTourStore } from '@/stores/tour-store';
import { getTourFromCacheOrNetwork, syncTourForOffline } from '@/lib/offline/sync';
import { showsAreaTag } from '@/lib/site-categories';
import { AreaBadge } from '@/components/location/AreaBadge';
import { CategoryBadges } from '@/components/location/CategoryBadge';
import { cn, arrivalRadius, formatDistance, calculateDistance, calculateWalkingTime, formatWalkingTime, calculateSteps, formatSteps, calculateDrivingTime, formatDrivingTime } from '@/lib/utils';
import { useGeolocation } from '@/hooks/use-geolocation';
import type { TourWithSites, Site, SiteWithMedia, FunFact } from '@/types';

type ViewMode = 'map' | 'list';

// Tours that collect every site rather than a walkable sequence; their map
// shows pins only, without the connecting route line.
const NO_ROUTE_TOURS = new Set(['historical-walking-tour-of-santa-barbara']);

export default function TenantTourPage() {
  const params = useParams();
  const router = useRouter();
  const tourId = params.tourId as string;
  const orgSlug = params.orgSlug as string;
  const stamps = stampsEnabled(orgSlug);

  const tenant = useTenantOptional();
  const orgName = tenant?.organization.name ?? '';
  const orgLogoUrl = tenant?.organization.icon_url || tenant?.organization.logo_url || '/logo.png';

  const [tour, setTour] = useState<TourWithSites | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('map');
  const [isSyncing, setIsSyncing] = useState(false);

  const [justStampedSiteId, setJustStampedSiteId] = useState<string | null>(null);
  const [showStampEarned, setShowStampEarned] = useState(false);
  const [stampedSiteOrder, setStampedSiteOrder] = useState(1);
  const [showTourComplete, setShowTourComplete] = useState(false);
  // Tours with a Tour Complete page finish there (feedback / support / another tour)
  useEffect(() => {
    if (showTourComplete && hasCompletionPage(orgSlug)) router.push(`/t/${orgSlug}/tour-complete`);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showTourComplete, orgSlug]);
  const [showFeedback, setShowFeedback] = useState(false);

  const [showDidYouKnow, setShowDidYouKnow] = useState(false);
  const [currentFact, setCurrentFact] = useState('');
  const [currentFactAudioUrl, setCurrentFactAudioUrl] = useState<string | null>(null);
  const [shownFactIndices, setShownFactIndices] = useState<Record<string, number[]>>({});

  // In-app navigation mode
  const [navigatingToSite, setNavigatingToSite] = useState<Site | null>(null);
  const [showNextStopToast, setShowNextStopToast] = useState(false);
  const [travelMode, setTravelMode] = useState<'walking' | 'driving'>('walking');

  // Fun facts from DB keyed by site_id
  const [factsBySite, setFactsBySite] = useState<Record<string, { text: string; audioUrl: string | null }[]>>({});

  const {
    selectedSite,
    setSelectedSite,
    setCurrentTour,
    tourProgress,
    markSiteVisited,
    startTour,
    completeTour,
    lastVisitedSiteId,
    clearLastVisited,
  } = useTourStore();

  const { userLocation, getCurrentPosition } = useGeolocation();

  // Load fun facts from DB
  useEffect(() => {
    async function loadFacts() {
      try {
        const res = await fetch(`/api/fun-facts?tourId=${tourId}`);
        if (res.ok) {
          const facts: FunFact[] = await res.json();
          const grouped: Record<string, { text: string; audioUrl: string | null }[]> = {};
          for (const f of facts) {
            if (!grouped[f.site_id]) grouped[f.site_id] = [];
            grouped[f.site_id].push({ text: f.fact_text, audioUrl: f.audio_url || null });
          }
          setFactsBySite(grouped);
        }
      } catch {
        // Fun facts are optional — fail silently
      }
    }
    loadFacts();
  }, [tourId]);

  const showFactForSite = useCallback((siteId: string) => {
    if (!funFactsEnabled(orgSlug)) return; // off for tours without fun facts yet
    const facts = factsBySite[siteId] || [];
    if (facts.length === 0) return;
    const shown = shownFactIndices[siteId] || [];
    const unseen = facts.map((_, i) => i).filter((i) => !shown.includes(i));
    if (unseen.length === 0) return;
    const pick = unseen[Math.floor(Math.random() * unseen.length)];
    setShownFactIndices((prev) => ({
      ...prev,
      [siteId]: [...(prev[siteId] || []), pick],
    }));
    setCurrentFact(facts[pick].text);
    setCurrentFactAudioUrl(facts[pick].audioUrl);
    setShowDidYouKnow(true);
  }, [factsBySite, shownFactIndices, orgSlug]);

  // Fetch tour data
  useEffect(() => {
    async function loadTour() {
      try {
        setLoading(true);
        const tourData = await getTourFromCacheOrNetwork(tourId);
        if (tourData) {
          setTour(tourData);
          setCurrentTour(tourData);
          if (!tourProgress[tourData.id]) {
            startTour(tourData.id);
          }
        } else {
          setError('Tour not found');
        }
      } catch (err) {
        setError('Failed to load tour');
        console.error(err);
      } finally {
        setLoading(false);
      }
    }

    loadTour();
  }, [tourId, setCurrentTour, tourProgress, startTour]);

  const handleSync = async () => {
    if (!tour) return;
    setIsSyncing(true);
    try {
      await syncTourForOffline(tour.id);
    } catch (err) {
      console.error('Sync failed:', err);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleShare = async () => {
    if (!tour) return;
    const url = window.location.href;
    if (navigator.share) {
      await navigator.share({
        title: tour.name,
        text: tour.description || 'Check out this walking tour!',
        url,
      });
    } else {
      await navigator.clipboard.writeText(url);
      alert('Link copied to clipboard!');
    }
  };

  const buildMapsUrl = (target: Site, lat?: number, lng?: number, mode: 'walking' | 'driving' = travelMode): string => {
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const isMac = /Macintosh/.test(navigator.userAgent);
    const origin = lat && lng ? `${lat},${lng}` : '';
    const appleFlag = mode === 'driving' ? 'd' : 'w';
    const googleMode = mode === 'driving' ? 'driving' : 'walking';
    if (isIOS || isMac) {
      return origin
        ? `maps://maps.apple.com/?saddr=${origin}&daddr=${target.latitude},${target.longitude}&dirflg=${appleFlag}`
        : `maps://maps.apple.com/?daddr=${target.latitude},${target.longitude}&dirflg=${appleFlag}`;
    }
    return origin
      ? `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${target.latitude},${target.longitude}&travelmode=${googleMode}`
      : `https://www.google.com/maps/dir/?api=1&destination=${target.latitude},${target.longitude}&travelmode=${googleMode}`;
  };

  const handleStartWalking = async () => {
    if (!tour) return;

    let lat = userLocation?.latitude;
    let lng = userLocation?.longitude;
    if (!lat || !lng) {
      try {
        const pos = await getCurrentPosition();
        lat = pos.latitude;
        lng = pos.longitude;
      } catch {
        // Permission denied — fall back to Stop 1
      }
    }

    const visited = tourProgress[tour.id]?.visitedSites || [];
    const unvisited = tour.sites.filter((s) => !visited.includes(s.id));
    const candidates = unvisited.length > 0 ? unvisited : tour.sites;

    let target = [...candidates].sort((a, b) => a.display_order - b.display_order)[0];
    if (lat && lng) {
      target = candidates.reduce((nearest, site) => {
        const d = calculateDistance(lat!, lng!, site.latitude, site.longitude);
        const nd = calculateDistance(lat!, lng!, nearest.latitude, nearest.longitude);
        return d < nd ? site : nearest;
      });
    }

    setNavigatingToSite(target);
    window.open(buildMapsUrl(target, lat, lng), '_blank');
  };

  const triggerStampCelebration = useCallback(
    (siteId: string) => {
      if (!tour) return;
      const progress = tourProgress[tour.id];
      const alreadyVisited = progress?.visitedSites.includes(siteId);
      if (alreadyVisited) return;

      const site = tour.sites.find((s) => s.id === siteId);
      if (!site) return;

      markSiteVisited(tour.id, siteId);
      setJustStampedSiteId(siteId);
      setStampedSiteOrder(site.display_order);
      setShowStampEarned(true);

      const newVisitedCount = (progress?.visitedSites.length || 0) + 1;
      if (newVisitedCount >= tour.sites.length) {
        completeTour(tour.id);
        setTimeout(() => setShowTourComplete(true), 2400);
      }

      setTimeout(() => showFactForSite(siteId), 2400);
      setTimeout(() => setJustStampedSiteId(null), 600);
    },
    [tour, tourProgress, markSiteVisited, completeTour, showFactForSite]
  );

  const handleSiteClick = (site: Site) => {
    setSelectedSite(site);
    if (tour) {
      const progress = tourProgress[tour.id];
      const alreadyVisited = progress?.visitedSites.includes(site.id);
      if (!alreadyVisited) {
        triggerStampCelebration(site.id);
      } else {
        showFactForSite(site.id);
      }
    }
  };

  // Auto-arrival detection: stamp + advance to next stop when within 50m
  // (anywhere inside the circle for an area stop)
  useEffect(() => {
    if (!navigatingToSite || !userLocation || !tour) return;

    const dist = calculateDistance(
      userLocation.latitude,
      userLocation.longitude,
      navigatingToSite.latitude,
      navigatingToSite.longitude
    );

    if (dist <= arrivalRadius(navigatingToSite)) {
      triggerStampCelebration(navigatingToSite.id);

      setTimeout(() => {
        const visited = tourProgress[tour.id]?.visitedSites || [];
        const nextVisited = [...visited, navigatingToSite.id];
        const nextStop = tour.sites
          .filter((s) => !nextVisited.includes(s.id))
          .sort((a, b) => a.display_order - b.display_order)[0];
        if (nextStop) {
          setNavigatingToSite(nextStop);
        } else {
          setNavigatingToSite(null);
        }
      }, 2600);
    }
  }, [userLocation, navigatingToSite, tour, tourProgress, triggerStampCelebration]);

  // Auto-dismiss next-stop toast after 4 seconds
  useEffect(() => {
    if (!showNextStopToast) return;
    const t = setTimeout(() => setShowNextStopToast(false), 4000);
    return () => clearTimeout(t);
  }, [showNextStopToast]);

  // Watch for GPS-triggered visits
  useEffect(() => {
    if (lastVisitedSiteId && tour) {
      const progress = tourProgress[tour.id];
      const justVisited = progress?.visitedSites.includes(lastVisitedSiteId);
      if (justVisited) {
        const site = tour.sites.find((s) => s.id === lastVisitedSiteId);
        if (site) {
          setJustStampedSiteId(lastVisitedSiteId);
          setStampedSiteOrder(site.display_order);
          setShowStampEarned(true);

          if (progress && progress.visitedSites.length >= tour.sites.length) {
            completeTour(tour.id);
            setTimeout(() => setShowTourComplete(true), 2400);
          }
          setTimeout(() => showFactForSite(site.id), 2400);
          setTimeout(() => setJustStampedSiteId(null), 600);
        }
      }
      clearLastVisited();
    }
  }, [lastVisitedSiteId, tour, tourProgress, clearLastVisited, completeTour, showFactForSite]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary" />
      </div>
    );
  }

  if (error || !tour) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4">
        <h1 className="text-xl font-semibold mb-2">Tour Not Found</h1>
        <p className="text-muted-foreground mb-4">{error || 'This tour could not be found.'}</p>
        <Button asChild>
          <Link href={`/t/${orgSlug}`}>Back to Home</Link>
        </Button>
      </div>
    );
  }

  const progress = tourProgress[tour.id];
  const visitedCount = progress?.visitedSites.length || 0;
  const totalSites = tour.sites.length;

  const selectedSiteWithMedia = tour.sites.find(
    (s) => s.id === selectedSite?.id
  ) as SiteWithMedia | undefined;

  return (
    <div className="h-screen flex flex-col">
      {/* Header */}
      <header className="flex-shrink-0 bg-background border-b safe-area-inset-top">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <Link href={`/t/${orgSlug}`} className="flex items-center gap-2">
              <Image
                src={orgLogoUrl}
                alt={orgName || 'Walking Tour'}
                width={40}
                height={40}
                className="rounded-full"
              />
            </Link>
            <div>
              <h1 className="font-semibold">{tour.name}</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowFeedback(true)}
              aria-label="Give feedback"
            >
              <MessageSquare className="w-5 h-5" />
            </Button>
            <Button variant="ghost" size="icon" onClick={handleShare}>
              <Share2 className="w-5 h-5" />
            </Button>
            <SyncButton onSync={handleSync} isSyncing={isSyncing} className="hidden md:flex" />
          </div>
        </div>
        {stamps && (
          <StampCard
            sites={tour.sites}
            visitedSiteIds={progress?.visitedSites || []}
            justStampedSiteId={justStampedSiteId}
            accent
          />
        )}

        {/* Navigation bar */}
        {navigatingToSite ? (
          <div className="border-t bg-primary text-primary-foreground px-4 py-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Navigation className="w-4 h-4 flex-shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-tight truncate">
                    Stop {navigatingToSite.display_order}: {navigatingToSite.name}
                  </p>
                  {userLocation && (() => {
                    const dist = calculateDistance(
                      userLocation.latitude,
                      userLocation.longitude,
                      navigatingToSite.latitude,
                      navigatingToSite.longitude
                    );
                    if (travelMode === 'driving') {
                      return (
                        <p className="text-xs opacity-80">
                          {formatDistance(dist)} · {formatDrivingTime(calculateDrivingTime(dist))}
                        </p>
                      );
                    }
                    return (
                      <p className="text-xs opacity-80">
                        {formatDistance(dist)} · {formatWalkingTime(calculateWalkingTime(dist))} · {formatSteps(calculateSteps(dist))}
                      </p>
                    );
                  })()}
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <a
                  href={buildMapsUrl(
                    navigatingToSite,
                    userLocation?.latitude,
                    userLocation?.longitude
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs underline opacity-80 hover:opacity-100 whitespace-nowrap"
                >
                  Open in Maps
                </a>
                <button
                  onClick={() => setNavigatingToSite(null)}
                  className="opacity-70 hover:opacity-100 p-0.5"
                  aria-label="Cancel navigation"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="px-4 pt-2 pb-2 border-t bg-primary/5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Travel mode:</span>
              <div className="flex rounded-md border bg-muted p-0.5 gap-0.5">
                <button
                  onClick={() => setTravelMode('walking')}
                  className={cn(
                    'flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors',
                    travelMode === 'walking' ? 'bg-background shadow text-foreground' : 'text-muted-foreground'
                  )}
                >
                  <Footprints className="w-3 h-3" /> Walk
                </button>
                <button
                  onClick={() => setTravelMode('driving')}
                  className={cn(
                    'flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors',
                    travelMode === 'driving' ? 'bg-background shadow text-foreground' : 'text-muted-foreground'
                  )}
                >
                  <Car className="w-3 h-3" /> Drive
                </button>
              </div>
            </div>
            <Button
              className="w-full bg-primary text-primary-foreground hover:bg-primary/80 gap-2"
              onClick={handleStartWalking}
            >
              {travelMode === 'driving' ? <Car className="w-4 h-4" /> : <Navigation className="w-4 h-4" />}
              {(tourProgress[tour.id]?.visitedSites.length || 0) > 0
                ? 'Navigate to Next Stop'
                : travelMode === 'driving' ? 'Start Driving Directions' : 'Start Walking Tour'}
            </Button>
          </div>
        )}
      </header>

      {/* Main Content */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        <div className={cn('flex-1', viewMode === 'list' && 'hidden md:block')}>
          <TourMap
            sites={tour.sites}
            onSiteClick={handleSiteClick}
            showRoute={!NO_ROUTE_TOURS.has(tour.slug ?? tourId)}
            className="h-full"
          />
        </div>

        <div
          className={cn(
            'md:w-96 md:border-l overflow-y-auto bg-background',
            viewMode === 'map' && 'hidden md:block'
          )}
        >
          <div className="p-4 space-y-4">
            <div className="md:hidden">
              <SyncButton onSync={handleSync} isSyncing={isSyncing} className="w-full justify-center" />
            </div>

            <div className="space-y-3">
              {tour.sites
                .sort((a, b) => a.display_order - b.display_order)
                .map((site) => {
                  const isVisited = progress?.visitedSites.includes(site.id);
                  const isSelected = selectedSite?.id === site.id;
                  const distance = userLocation
                    ? calculateDistance(
                        userLocation.latitude,
                        userLocation.longitude,
                        site.latitude,
                        site.longitude
                      )
                    : null;

                  return (
                    <Card
                      key={site.id}
                      className={cn(
                        'cursor-pointer transition-all',
                        isSelected && 'ring-2 ring-primary',
                        isVisited && 'bg-muted/50'
                      )}
                      onClick={() => handleSiteClick(site)}
                    >
                      <CardHeader className="p-4 pb-2">
                        <div className="flex items-start justify-between">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="flex-shrink-0 w-6 h-6 rounded-full bg-secondary text-secondary-foreground flex items-center justify-center text-sm font-medium">
                              {site.display_order}
                            </span>
                            <CardTitle className="text-base">{site.name}</CardTitle>
                            <CategoryBadges site={site} />
                            {showsAreaTag(site) && <AreaBadge />}
                          </div>
                          <div
                            className={cn(
                              'flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300',
                              isVisited
                                ? 'bg-secondary text-secondary-foreground'
                                : 'border-2 border-dashed border-muted-foreground/40 text-muted-foreground'
                            )}
                          >
                            {isVisited ? (
                              <Check className="w-3.5 h-3.5" strokeWidth={3} />
                            ) : (
                              <span>{site.display_order}</span>
                            )}
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="p-4 pt-0">
                        {site.description && (
                          <CardDescription className="line-clamp-2 mb-2">
                            {plainText(site.description)}
                          </CardDescription>
                        )}
                        {distance !== null && (
                          <p className="text-xs text-muted-foreground">
                            {site.is_area && distance <= arrivalRadius(site)
                              ? "You're in this neighborhood"
                              : !site.is_area && distance <= 9 // ~30 ft
                                ? "You're here"
                                : `${formatDistance(distance)} away`}
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
            </div>
          </div>
        </div>

        {selectedSiteWithMedia && (
          <div className="fixed inset-x-0 bottom-0 md:absolute md:inset-auto md:bottom-4 md:left-4 md:right-auto md:w-96 bg-background border-t md:border md:rounded-lg shadow-lg max-h-[60vh] overflow-y-auto safe-area-inset-bottom z-10">
            <div className="p-4">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-semibold text-lg">{selectedSiteWithMedia.name}</h3>
                  <CategoryBadges site={selectedSiteWithMedia} className="mt-1" />
                  {selectedSiteWithMedia.is_area && (
                    <p className="text-sm text-muted-foreground mt-0.5">
                      {showsAreaTag(selectedSiteWithMedia) && <AreaBadge className="mr-2" />}
                      {selectedSiteWithMedia.start_point?.trim() ? `Start: ${selectedSiteWithMedia.start_point.trim()}` : 'Explore the surrounding blocks'}
                    </p>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedSite(null)}
                >
                  Close
                </Button>
              </div>

              {selectedSiteWithMedia.media.filter((m) => m.file_type === 'image').length > 0 && (
                <ImageGallery
                  images={selectedSiteWithMedia.media.filter((m) => m.file_type === 'image')}
                  className="mb-4"
                />
              )}

              {selectedSiteWithMedia.description && (
                <p className="text-sm text-muted-foreground mb-4">
                  {plainText(selectedSiteWithMedia.description)}
                </p>
              )}

              {selectedSiteWithMedia.audio_url && (
                <AudioPlayer
                  audioUrl={selectedSiteWithMedia.audio_url}
                  siteId={selectedSiteWithMedia.id}
                  siteName={selectedSiteWithMedia.name}
                  className="mb-4"
                />
              )}

              <Button
                className="w-full"
                onClick={() => {
                  window.open(buildMapsUrl(selectedSiteWithMedia, userLocation?.latitude, userLocation?.longitude), '_blank');
                }}
              >
                Navigate to this site
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Mobile View Toggle */}
      <div className="md:hidden flex-shrink-0 border-t bg-background safe-area-inset-bottom">
        <div className="flex">
          <button
            onClick={() => setViewMode('map')}
            className={cn(
              'flex-1 flex items-center justify-center gap-2 py-3',
              viewMode === 'map' ? 'text-primary' : 'text-muted-foreground'
            )}
          >
            <MapIcon className="w-5 h-5" />
            <span>Map</span>
          </button>
          <button
            onClick={() => setViewMode('list')}
            className={cn(
              'flex-1 flex items-center justify-center gap-2 py-3',
              viewMode === 'list' ? 'text-primary' : 'text-muted-foreground'
            )}
          >
            <List className="w-5 h-5" />
            <span>Sites</span>
          </button>
        </div>
      </div>

      <MiniAudioPlayer className="fixed bottom-20 md:bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-64 z-20" />

      {/* Next-stop toast — appears after fun fact dismisses */}
      {showNextStopToast && navigatingToSite && (
        <div
          className="fixed bottom-16 md:bottom-8 inset-x-4 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 md:w-96 z-30 animate-slide-up cursor-pointer"
          onClick={() => setShowNextStopToast(false)}
        >
          <div className="bg-primary text-primary-foreground rounded-xl shadow-lg px-4 py-3 flex items-center gap-3">
            <Navigation className="w-4 h-4 flex-shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-wide opacity-75 leading-none mb-0.5">
                Continue to
              </p>
              <p className="text-sm font-bold leading-tight truncate">
                Stop {navigatingToSite.display_order}: {navigatingToSite.name}
              </p>
              {userLocation && (() => {
                const dist = calculateDistance(
                  userLocation.latitude,
                  userLocation.longitude,
                  navigatingToSite.latitude,
                  navigatingToSite.longitude
                );
                const timeStr = travelMode === 'driving'
                  ? formatDrivingTime(calculateDrivingTime(dist))
                  : formatWalkingTime(calculateWalkingTime(dist));
                return (
                  <p className="text-xs opacity-75 mt-0.5">
                    {formatDistance(dist)} · {timeStr}
                  </p>
                );
              })()}
            </div>
            <ChevronRight className="w-5 h-5 flex-shrink-0 opacity-80" />
          </div>
        </div>
      )}

      {stamps && showStampEarned && (
        <StampEarnedOverlay
          siteOrder={stampedSiteOrder}
          visitedCount={visitedCount}
          totalSites={totalSites}
          onDismiss={() => setShowStampEarned(false)}
        />
      )}

      {showDidYouKnow && (
        <DidYouKnowPopup
          fact={currentFact}
          audioUrl={currentFactAudioUrl}
          onDismiss={() => {
            setShowDidYouKnow(false);
            if (navigatingToSite) setShowNextStopToast(true);
          }}
        />
      )}

      {showTourComplete && !hasCompletionPage(orgSlug) && (
        <TourCompleteOverlay
          showStamps={stamps}
          sites={tour.sites}
          visitedSiteIds={progress?.visitedSites || []}
          onBrowseSites={() => {
            setShowTourComplete(false);
            setViewMode('list');
          }}
          onDone={() => setShowTourComplete(false)}
          onFeedback={() => {
            setShowTourComplete(false);
            setShowFeedback(true);
          }}
        />
      )}

      {showFeedback && (
        <FeedbackModal
          orgSlug={orgSlug}
          onClose={() => setShowFeedback(false)}
        />
      )}
    </div>
  );
}
