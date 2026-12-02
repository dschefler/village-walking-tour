'use client';

import Image from 'next/image';
import { MapPin } from 'lucide-react';
import type { Media } from '@/types';
import { getStorageMediaUrl } from '@/lib/utils';
import { AreaBadge } from './AreaBadge';
import { CategoryBadges } from './CategoryBadge';
import { siteCategoryKeys } from '@/lib/site-categories';
import { useLocale } from '@/lib/i18n/client';

interface LocationHeroProps {
  name: string;
  primaryImage?: Media & { is_primary: boolean; display_order: number };
  address?: string | null;
  isArea?: boolean;
  category?: string | null;
  categories?: string[] | null;
}

const getImageUrl = getStorageMediaUrl;

// Street name stops are about the street itself, so the address line under the title is left off
const hidesAddress = (site: { category?: string | null; categories?: string[] | null }) =>
  siteCategoryKeys(site).includes('street_names');

export function LocationHero({ name, primaryImage, address, isArea, category, categories }: LocationHeroProps) {
  const { t } = useLocale();
  return (
    <div className="relative">
      {primaryImage ? (
        <div className="relative aspect-[21/9] md:aspect-[3/1] w-full">
          <Image
            src={getImageUrl(primaryImage.storage_path)}
            alt={primaryImage.alt_text || name}
            fill
            className="object-cover"
            priority
            sizes="100vw"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
          {primaryImage.photo_credit && (
            <div className="absolute bottom-2 right-3 z-10">
              <span className="text-white/70 text-[10px]">
                {t('Photo: {credit}', { credit: primaryImage.photo_credit })}
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="aspect-[21/9] md:aspect-[3/1] w-full bg-gradient-to-br from-primary to-primary/80" />
      )}

      <div className="absolute bottom-0 left-0 right-0 p-6 md:p-8">
        <div className="container mx-auto">
          {(category || categories?.length || isArea) && (
            <div className="flex flex-wrap gap-2 mb-2">
              <CategoryBadges site={{ category, categories }} />
              {isArea && <AreaBadge className="bg-black/40 text-white" />}
            </div>
          )}
          <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold text-white mb-2">
            {name}
          </h1>
          {address && !hidesAddress({ category, categories }) && (
            <p className="flex items-center gap-2 text-white/80 text-lg">
              <MapPin className="w-5 h-5" />
              {address}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
