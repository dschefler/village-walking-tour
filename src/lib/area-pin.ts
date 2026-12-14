import { getAreaShape } from '@/lib/area-shapes';
import { areaLabelPoint, areaPinOffset } from '@/lib/map-design';

type PinSite = { id: string; name?: string; latitude: number; longitude: number; is_area?: boolean };

/**
 * Where a stop's map pin goes. A neighborhood has its pin
 * just above the neighborhood's name (in the middle of the shaded area);
 * everything else sits on its own location. Use with anchor="bottom".
 */
export function sitePinPosition(site: PinSite, slug?: string | null): { longitude: number; latitude: number; offset?: [number, number] } {
  if (!site.is_area) return { longitude: site.longitude, latitude: site.latitude };
  // A circle area's name sits on the stop's own location
  const ring = getAreaShape(site.id);
  const [longitude, latitude] = ring ? areaLabelPoint(site.name, ring, slug) : [site.longitude, site.latitude];
  return { longitude, latitude, offset: areaPinOffset(site.name) };
}
