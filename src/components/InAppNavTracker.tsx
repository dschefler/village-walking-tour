'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { bumpNavDepth } from '@/lib/tour-session';

/** Counts in-app page views so "Back" buttons know there's an app page to return to */
export function InAppNavTracker() {
  const pathname = usePathname();
  useEffect(() => { bumpNavDepth(); }, [pathname]);
  return null;
}
