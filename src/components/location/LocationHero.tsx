'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import { MapPin, ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { hasInAppHistory, activeTourHref } from '@/lib/tour-session';
import type { Media } from '@/types';
import { getStorageMediaUrl } from '@/lib/utils';
import { AreaBadge } from './AreaBadge';
import { CategoryBadges } from './CategoryBadge';
import { siteCategoryKeys, showsAreaTag } from '@/lib/site-categories';
import { useLocale } from '@/lib/i18n/client';

interface LocationHeroProps {
  name: string;
  primaryImage?: Media & { is_primary: boolean; display_order: number };
  address?: string | null;
  isArea?: boolean;
  category?: string | null;
  categories?: string[] | null;
  /** Shows a "Back to Locations" button over the top of the photo */
  backHref?: string;
}

const getImageUrl = getStorageMediaUrl;

// Street name stops are about the street itself, so the address line under the title is left off
const hidesAddress = (site: { category?: string | null; categories?: string[] | null }) =>
  siteCategoryKeys(site).includes('street_names');

export function LocationHero({ name, primaryImage, address, isArea, category, categories, backHref }: LocationHeroProps) {
  const { t } = useLocale();
  const router = useRouter();
  // Coming from inside the app (map, list, filter), go back so the list keeps its place;
  // arriving from Google or a shared link, go to the locations page
  // With a tour in progress, this button leads straight back to it
  const [tourHref, setTourHref] = useState<string | null>(null);
  useEffect(() => { setTourHref(activeTourHref()); }, []);
  const goBack = (e: React.MouseEvent) => {
    if (tourHref) {
      e.preventDefault();
      router.push(tourHref);
      return;
    }
    // Came here from another page of the app (the map, a list): go back to it
    // as it was. Arrived from Google or a shared link: the link.
    if (hasInAppHistory() && window.history.length > 1) {
      e.preventDefault();
      router.back();
    }
  };
  return (
    // The text sits in normal flow at the bottom of the box, so a long title grows the header
    // instead of being cut off; the photo fills the box behind it.
    <div className="relative flex flex-col justify-end w-full aspect-[16/10] sm:aspect-[2/1] md:aspect-[3/1]">
      {primaryImage ? (
        <>
          <Image
            src={getImageUrl(primaryImage.storage_path)}
            alt={primaryImage.alt_text || name}
            fill
            className="object-cover"
            priority
            sizes="100vw"
          />
          <div className="absolute inset-0 bg-black/20" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/10" />
          {primaryImage.photo_credit && (
            <div className="absolute bottom-2 right-3 z-10">
              <span className="text-white/70 text-[10px]">
                {t('Photo: {credit}', { credit: primaryImage.photo_credit })}
              </span>
            </div>
          )}
        </>
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-primary to-primary/80" />
      )}

      {backHref && (
        <a
          href={tourHref ?? backHref}
          onClick={goBack}
          className="absolute top-3 left-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-3.5 py-2 text-sm font-semibold text-white backdrop-blur-sm hover:bg-black/70 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          {tourHref ? t('Back to Your Tour') : t('Back to Locations')}
        </a>
      )}

      <div className="relative px-4 pt-16 pb-6 md:p-8">
        <div className="container mx-auto">
          {(category || categories?.length || isArea) && (
            <div className="flex flex-wrap gap-2 mb-2">
              <CategoryBadges site={{ category, categories }} />
              {showsAreaTag({ is_area: isArea, category, categories }) && <AreaBadge className="bg-black/40 text-white" />}
            </div>
          )}
          <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold text-white mb-2 break-words leading-tight [text-shadow:0_1px_4px_rgba(0,0,0,0.6)]">
            {name}
          </h1>
          {address && !hidesAddress({ category, categories }) && (
            <p className="flex items-start gap-2 text-white/90 text-base md:text-lg [text-shadow:0_1px_3px_rgba(0,0,0,0.6)]">
              <MapPin className="w-5 h-5 mt-0.5 shrink-0" />
              <span>{address}</span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
