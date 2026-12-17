'use client';

import { useEffect, useState } from 'react';
import { useProximityNotifications } from '@/hooks/use-proximity-notifications';
import { activeTourHref } from '@/lib/tour-session';
import { useNotificationStore } from '@/stores/notification-store';
import { ProximityNotificationContainer } from '@/components/pwa/ProximityNotification';
import { TourCompletePromptContainer } from '@/components/pwa/TourCompletePrompt';

interface LocationArrivalTrackerProps {
  locationId: string;
  locationName: string;
  latitude: number;
  longitude: number;
  isArea?: boolean;
  areaRadiusM?: number;
}

export function LocationArrivalTracker({
  locationId,
  locationName,
  latitude,
  longitude,
  isArea,
  areaRadiusM,
}: LocationArrivalTrackerProps) {
  const { enabled } = useNotificationStore();
  // On a tour, the tour page handles arrivals; this page stays quiet
  const [onTour, setOnTour] = useState(true);
  useEffect(() => { setOnTour(!!activeTourHref()); }, []);

  // Create a single-site array for proximity tracking
  const sites = onTour ? [] : [{
    id: locationId,
    name: locationName,
    latitude,
    longitude,
    is_area: isArea,
    area_radius_m: areaRadiusM,
  }];

  // Track arrival at this single location
  useProximityNotifications({
    sites: sites as any[],
    finalSiteId: locationId, // Single location is always the final destination
    onFinalDestinationReached: (siteName) => {
      console.log('Arrived at location:', siteName);
    },
  });

  // Only render notification components if notifications are enabled
  if (!enabled || onTour) return null;

  return (
    <>
      <ProximityNotificationContainer />
      <TourCompletePromptContainer />
    </>
  );
}
