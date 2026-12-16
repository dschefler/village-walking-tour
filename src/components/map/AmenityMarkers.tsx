'use client';

import { useState } from 'react';
import { Marker, Popup } from 'react-map-gl';
import { Bike, ExternalLink, SquareParking, Zap, type LucideIcon } from 'lucide-react';
import { AMENITY_STYLES, type AmenityKind, type MapAmenity } from '@/lib/map-amenities';
import { useLocale } from '@/lib/i18n/client';

const ICONS: Record<Exclude<AmenityKind, 'loop'>, LucideIcon> = {
  parking: SquareParking,
  ev: Zap,
  bike: Bike,
};

const KINDS: AmenityKind[] = ['parking', 'ev', 'bike', 'loop'];

/** Loop shuttle stops: the blue circle with a pink star painted at each stop (as on the Loop map) */
function LoopStar({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="#3F76BC" />
      <path fill="#EF97A3" d="M12.00 4.50 L14.03 9.91 L19.80 10.17 L15.28 13.77 L16.82 19.33 L12.00 16.15 L7.18 19.33 L8.72 13.77 L4.20 10.17 L9.97 9.91Z" />
    </svg>
  );
}
const LOOP_LOGO = '/map-icons/loop-logo.png';

/**
 * Parking / EV / bike markers with a one-line legend along the map's top edge.
 * Markers are always shown; tapping a legend item makes every marker of that
 * kind pulse so it's easy to spot. Rendered inside a react-map-gl <Map>;
 * markers are square so they read as distinct from the round tour-site pins.
 */
export function AmenityMarkers({ amenities }: { amenities: MapAmenity[] }) {
  const [highlighted, setHighlighted] = useState<Set<AmenityKind>>(() => new Set());
  const [open, setOpen] = useState<MapAmenity | null>(null);
  const { t } = useLocale();

  if (amenities.length === 0) return null;

  const presentKinds = KINDS.filter((k) => amenities.some((a) => a.kinds.includes(k)));

  const toggle = (kind: AmenityKind) => {
    setHighlighted((prev) => {
      const next = new Set(prev);
      if (next.has(kind)) next.delete(kind);
      else next.add(kind);
      return next;
    });
    setOpen(null);
  };

  return (
    <>
      {amenities.map((amenity) => {
        // A lot with chargers shows as EV while EV is highlighted
        const litKind = amenity.kinds.find((k) => highlighted.has(k));
        const shownKind = litKind ?? amenity.kinds[0];
        const color = AMENITY_STYLES[shownKind].color;
        const hasEvBadge = shownKind !== 'ev' && amenity.kinds.includes('ev');

        if (shownKind === 'loop') {
          return (
            <Marker
              key={amenity.id}
              longitude={amenity.longitude}
              latitude={amenity.latitude}
              anchor="center"
              style={{ zIndex: litKind ? 5 : 3 }}
              onClick={(e) => {
                e.originalEvent.stopPropagation();
                setOpen(amenity);
              }}
            >
              <button
                type="button"
                aria-label={amenity.name}
                className={`relative min-h-0 min-w-0 block w-5 h-5 rounded-full shadow-md cursor-pointer transition-transform ${
                  litKind ? 'scale-150' : 'hover:scale-110'
                }`}
              >
                {litKind && (
                  <span className="absolute inset-0 -z-10 rounded-full animate-ping" style={{ backgroundColor: color }} aria-hidden="true" />
                )}
                <LoopStar className="block w-full h-full" />
              </button>
            </Marker>
          );
        }
        const Icon = ICONS[shownKind];

        return (
          <Marker
            key={amenity.id}
            longitude={amenity.longitude}
            latitude={amenity.latitude}
            anchor="center"
            style={{ zIndex: litKind ? 5 : undefined }}
            onClick={(e) => {
              e.originalEvent.stopPropagation();
              setOpen(amenity);
            }}
          >
            <button
              type="button"
              aria-label={amenity.name}
              className={`relative flex items-center justify-center w-4 h-4 rounded border border-white shadow cursor-pointer transition-transform ${
                litKind ? 'scale-150' : 'opacity-90 hover:opacity-100'
              }`}
              style={{ backgroundColor: color }}
            >
              {litKind && (
                <span className="absolute inset-0 -z-10 rounded animate-ping" style={{ backgroundColor: color }} aria-hidden="true" />
              )}
              <Icon className="w-2.5 h-2.5 text-white" />
              {hasEvBadge && (
                <span
                  className="absolute -top-1 -right-1 flex items-center justify-center w-2.5 h-2.5 rounded-full border border-white"
                  style={{ backgroundColor: AMENITY_STYLES.ev.color }}
                >
                  <Zap className="w-1.5 h-1.5 text-white" />
                </span>
              )}
            </button>
          </Marker>
        );
      })}

      {open && (
        <Popup
          longitude={open.longitude}
          latitude={open.latitude}
          anchor="bottom"
          offset={10}
          closeOnClick={false}
          onClose={() => setOpen(null)}
          maxWidth="260px"
          style={{ zIndex: 10 }}
        >
          <div className="pr-3 text-gray-900">
            {open.kinds.includes('loop') && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={LOOP_LOGO} alt="State Street Loop" className="float-right ml-2 h-14 w-auto" />
            )}
            <h4 className="font-semibold text-sm">{open.name}</h4>
            {open.address && <p className="text-xs text-gray-600">{open.address}</p>}
            {open.details.length > 0 && (
              <ul className="mt-1 space-y-0.5 text-xs text-gray-700">
                {open.details.map((d) => (
                  <li key={d}>{t(d)}</li>
                ))}
              </ul>
            )}
            <div className="mt-2 flex flex-col gap-1">
              {open.links.map((link) => (
                <a
                  key={link.url}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
                >
                  {t(link.label)}
                  <ExternalLink className="w-3 h-3" />
                </a>
              ))}
            </div>
          </div>
        </Popup>
      )}

      {/* Legend: one line on the map's top edge; tap to make that kind pulse */}
      <div className="absolute top-0 left-0 right-10 z-10 flex items-center gap-3 overflow-x-auto whitespace-nowrap rounded-br-md bg-white/90 px-2 py-1 shadow-sm [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {presentKinds.map((kind) => {
          const on = highlighted.has(kind);
          return (
            <button
              key={kind}
              type="button"
              onClick={() => toggle(kind)}
              aria-pressed={on}
              className={`min-h-0 min-w-0 shrink-0 inline-flex items-center gap-1 text-[11px] leading-none text-gray-800 ${
                on ? 'font-bold underline underline-offset-2' : 'font-medium'
              }`}
            >
              {kind === 'loop' ? (
                <LoopStar className={`w-3.5 h-3.5 ${on ? 'animate-pulse' : ''}`} />
              ) : (
                <span
                  className={`flex items-center justify-center w-3.5 h-3.5 rounded-sm ${on ? 'animate-pulse' : ''}`}
                  style={{ backgroundColor: AMENITY_STYLES[kind].color }}
                >
                  {(() => { const Icon = ICONS[kind]; return <Icon className="w-2.5 h-2.5 text-white" />; })()}
                </span>
              )}
              {t(AMENITY_STYLES[kind].label)}
            </button>
          );
        })}
      </div>
    </>
  );
}
