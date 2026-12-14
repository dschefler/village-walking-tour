'use client';

import { useEffect, useState } from 'react';
import { Source, Layer, Marker, useMap } from 'react-map-gl';
import { useTenantOptional } from '@/lib/context/tenant-context';
import { circleRing } from '@/lib/utils';
import { getAreaShape, getAreaTint } from '@/lib/area-shapes';
import { mapDesignFor, areaLabelPoint, type MapDesign } from '@/lib/map-design';

type AreaSite = { id: string; name?: string; latitude: number; longitude: number; is_area?: boolean; area_radius_m?: number };


/** Signed area of a ring (positive when counter-clockwise in lng/lat) */
function ringArea(ring: number[][]): number {
  let a = 0;
  for (let i = 0; i < ring.length - 1; i++) a += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  return a / 2;
}

/**
 * Overlap of two areas (Sutherland–Hodgman; the clip shape must be convex,
 * which the street-block outlines are). Closed ring, or null if they don't meet.
 */
function ringOverlap(subject: number[][], clip: number[][]): number[][] | null {
  const c = clip.slice(0, -1);
  if (ringArea(clip) < 0) c.reverse();
  let out = subject.slice(0, -1);
  for (let i = 0; i < c.length && out.length; i++) {
    const [a, b] = [c[i], c[(i + 1) % c.length]];
    const inside = (p: number[]) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >= 0;
    const cross = (p: number[], q: number[]) => {
      const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
      const t = ((a[0] - p[0]) * (b[1] - a[1]) - (a[1] - p[1]) * (b[0] - a[0])) / (dx * (b[1] - a[1]) - dy * (b[0] - a[0]));
      return [p[0] + t * dx, p[1] + t * dy];
    };
    const input = out;
    out = [];
    input.forEach((p, k) => {
      const prev = input[(k + input.length - 1) % input.length];
      if (inside(p)) {
        if (!inside(prev)) out.push(cross(prev, p));
        out.push(p);
      } else if (inside(prev)) out.push(cross(prev, p));
    });
  }
  return out.length >= 3 ? [...out, out[0]] : null;
}

/** Registers a diagonal-line fill pattern in the given color; returns its image name */
function useHatchPattern(color: string | undefined): string | null {
  const { current: map } = useMap();
  const name = color ? `hatch-${color.replace('#', '')}` : null;
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const m = map?.getMap();
    if (!m || !name || !color) return;
    const add = () => {
      if (!m.hasImage(name)) {
        const size = 16;
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = size;
        const ctx = canvas.getContext('2d')!;
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'square';
        // Three strokes so the lines join up seamlessly from tile to tile
        for (const o of [-size, 0, size]) {
          ctx.beginPath();
          ctx.moveTo(o, size);
          ctx.lineTo(o + size, 0);
          ctx.stroke();
        }
        m.addImage(name, ctx.getImageData(0, 0, size, size), { pixelRatio: 2 });
      }
      setReady(true);
    };
    add();
    m.on('style.load', add);
    return () => { m.off('style.load', add); };
  }, [map, name, color]);
  return ready ? name : null;
}

// Base-map layer the overlays are slipped under, so street names stay on top
const BASE_LABELS = 'road-label';
const POI_LABELS = 'poi-label';

// Shaded circles (or exact outlines, see area-shapes) for stops that are a
// neighborhood rather than one building. Each area has its own tint and its
// name in the middle; the edge is a dashed line in the tour's two colors, or
// in the area's own color for tours with a map design (see map-design).
// Render inside a react-map-gl <Map>; layer ids are suffixed so several maps
// on one page don't clash.
export function AreaCircles({
  sites,
  idSuffix = '',
  onAreaClick,
}: {
  sites: AreaSite[];
  idSuffix?: string;
  /** Tapping inside a neighborhood (not on a stop pin) opens that neighborhood */
  onAreaClick?: (siteId: string) => void;
}) {
  const tenant = useTenantOptional();
  const design = mapDesignFor(tenant?.organization.slug);
  const { current: map } = useMap();
  // Children can render before the base style has loaded; redraw once it has,
  // so the overlays can be placed under the base map's street names
  const [styleReady, setStyleReady] = useState(() => !!map?.getMap().isStyleLoaded());
  useEffect(() => {
    const m = map?.getMap();
    if (!m) return;
    if (m.isStyleLoaded()) { setStyleReady(true); return; }
    const done = () => setStyleReady(true);
    m.once('load', done);
    m.once('idle', done);
    return () => { m.off('load', done); m.off('idle', done); };
  }, [map]);
  const hasBaseLabels = styleReady && !!map?.getMap().getLayer(BASE_LABELS);
  const beforeId = hasBaseLabels ? BASE_LABELS : undefined;


  const trackColor = tenant?.organization.secondary_color || tenant?.organization.primary_color || '#3B82F6';
  const dashColor = tenant?.organization.primary_color || '#1E3A8A';
  const shapes = [
    ...sites.filter((s) => s.is_area).map((s) => ({
      id: s.id,
      name: s.name?.trim(),
      tint: getAreaTint(s.id),
      ring: getAreaShape(s.id) ?? circleRing(s.latitude, s.longitude, s.area_radius_m || 150),
    })),
    ...(design?.districts ?? [])
      .filter((d) => !sites.some((s) => s.is_area && s.name?.trim().toLowerCase() === d.name.toLowerCase()))
      .map((d) => ({
      id: `district:${d.name}`,
      name: d.name,
      tint: d.color,
      ring: [...d.ring, d.ring[0]],
    })),
  ];

  const shapesKey = shapes.map((x) => x.id).join(',');
  // Tap anywhere in a neighborhood's shaded area to open it. Stop pins stop
  // their own clicks, so tapping a stop inside the area still opens the stop.
  useEffect(() => {
    const m = map?.getMap();
    if (!m || !onAreaClick || !styleReady) return;
    const layer = `area-fill${idSuffix}`;
    const size = new Map(shapes.filter((x) => !x.id.startsWith('district:')).map((x) => [x.id, Math.abs(ringArea(x.ring))]));
    const pick = (e: { point: { x: number; y: number } }) => {
      if (!m.getLayer(layer)) return null;
      // Where areas overlap, open the smaller (more specific) one
      const hits = m.queryRenderedFeatures([e.point.x, e.point.y] as never, { layers: [layer] })
        .map((f) => String(f.properties?.id ?? ''))
        .filter((id) => size.has(id))
        .sort((a, b) => size.get(a)! - size.get(b)!);
      return hits[0] ?? null;
    };
    const onClick = (e: { point: { x: number; y: number } }) => { const id = pick(e); if (id) onAreaClick(id); };
    const onMove = (e: { point: { x: number; y: number } }) => { m.getCanvas().style.cursor = pick(e) ? 'pointer' : ''; };
    m.on('click', onClick);
    m.on('mousemove', onMove);
    return () => { m.off('click', onClick); m.off('mousemove', onMove); m.getCanvas().style.cursor = ''; };
  }, [map, onAreaClick, styleReady, idSuffix, shapesKey]);

  // Overlapping areas: diagonal lines in the first area's color over the shared part
  const hatches = (design?.hatchedOverlaps ?? []).flatMap(([top, under]) => {
    const a = shapes.find((s) => s.name?.toLowerCase() === top.toLowerCase());
    const b = shapes.find((s) => s.name?.toLowerCase() === under.toLowerCase());
    const ring = a && b ? ringOverlap(b.ring, a.ring) : null;
    return ring ? [{ tint: a!.tint, ring }] : [];
  });
  const hatchImage = useHatchPattern(hatches[0]?.tint);

  const data = {
    type: 'FeatureCollection' as const,
    features: shapes.map(({ id, tint, ring }) => ({
      type: 'Feature' as const,
      properties: { id, tint },
      geometry: { type: 'Polygon' as const, coordinates: [ring] },
    })),
  };
  const labels = {
    type: 'FeatureCollection' as const,
    features: shapes
      .filter((s) => s.name)
      .map(({ name, ring }) => ({
        type: 'Feature' as const,
        properties: { name: name! },
        geometry: { type: 'Point' as const, coordinates: areaLabelPoint(name, ring, tenant?.organization.slug) },
      })),
  };

  return (
    <>
      {shapes.length > 0 && (
        <Source id={`area-circles${idSuffix}`} type="geojson" data={data}>
          <Layer
            id={`area-fill${idSuffix}`}
            type="fill"
            beforeId={design ? beforeId : undefined}
            paint={{ 'fill-color': ['get', 'tint'], 'fill-opacity': design ? 0.3 : 0.22 }}
          />
          {design?.tintedEdges ? (
            <Layer
              id={`area-outline${idSuffix}`}
              type="line"
              beforeId={beforeId}
              layout={{ 'line-join': 'round' }}
              paint={{ 'line-color': ['get', 'tint'], 'line-width': 2.5, 'line-dasharray': [2, 1.5] }}
            />
          ) : (
            <>
              <Layer
                id={`area-track${idSuffix}`}
                type="line"
                layout={{ 'line-join': 'round' }}
                paint={{ 'line-color': trackColor, 'line-width': 3, 'line-opacity': 0.8 }}
              />
              <Layer
                id={`area-outline${idSuffix}`}
                type="line"
                layout={{ 'line-join': 'round' }}
                paint={{ 'line-color': dashColor, 'line-width': 3, 'line-dasharray': [2, 2] }}
              />
            </>
          )}
        </Source>
      )}

      {hatchImage && hatches.length > 0 && (
        <Source
          id={`area-hatch${idSuffix}`}
          type="geojson"
          data={{
            type: 'FeatureCollection',
            features: hatches.map(({ ring }) => ({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } })),
          }}
        >
          <Layer
            id={`area-hatch${idSuffix}`}
            type="fill"
            beforeId={beforeId}
            paint={{ 'fill-pattern': hatchImage, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 15, 0.55, 17, 0.3, 18, 0.2] }}
          />
        </Source>
      )}

      {design && styleReady && <MainStreet design={design} idSuffix={idSuffix} beforeId={beforeId} />}

      {labels.features.length > 0 && (
        <Source id={`area-labels${idSuffix}`} type="geojson" data={labels}>
          <Layer
            id={`area-label${idSuffix}`}
            type="symbol"
            minzoom={13}
            layout={{
              'text-field': ['get', 'name'],
              'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
              'text-size': ['interpolate', ['linear'], ['zoom'], 13, 11, 17, 15],
              'text-transform': 'uppercase',
              'text-letter-spacing': 0.08,
              'text-max-width': 8,
              'text-allow-overlap': true,
            }}
            paint={
              design
                ? { 'text-color': '#22313A', 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.8 }
                : { 'text-color': dashColor, 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.5 }
            }
          />
        </Source>
      )}

      {design && <BlockNumbers design={design} />}
    </>
  );
}

/**
 * The tour's main street drawn big and white with a dark edge and its own
 * label, plus bolder names for the major cross streets. Uses the base map's
 * own street geometry, so the highlight follows the real street.
 */
function MainStreet({ design, idSuffix, beforeId }: { design: MapDesign; idSuffix: string; beforeId?: string }) {
  const { current: map } = useMap();
  const isMain: unknown[] = ['in', design.mainStreet.name, ['coalesce', ['get', 'name'], '']];

  // Restyle the base map's street names once: major streets bold, the main
  // street's own small label hidden (it gets the big one below)
  useEffect(() => {
    const m = map?.getMap();
    if (!m) return;
    const apply = () => {
      if (!m.getLayer(BASE_LABELS)) return;
      const major = ['any', ...design.majorStreets.map((n) => ['in', n, ['coalesce', ['get', 'name'], '']])];
      m.setLayoutProperty(BASE_LABELS, 'text-font', [
        'case', major, ['literal', ['DIN Pro Bold', 'Arial Unicode MS Bold']],
        ['literal', ['DIN Pro Regular', 'Arial Unicode MS Regular']],
      ]);
      m.setLayoutProperty(BASE_LABELS, 'text-size', [
        'interpolate', ['linear'], ['zoom'],
        12, ['case', major, 11, 9],
        16, ['case', major, 15, 12],
        18, ['case', major, 18, 14],
      ]);
      m.setPaintProperty(BASE_LABELS, 'text-color', ['case', major, '#1F2D36', '#000000']);
      m.setPaintProperty(BASE_LABELS, 'text-halo-width', ['case', major, 1.6, 1]);
      // Place names (cafés, plazas, theaters…) sit on top of the shaded
      // neighborhoods; the base map draws them thin with a faint halo, which
      // washes out on a phone. Bold, slightly larger, darker, solid white edge.
      if (m.getLayer(POI_LABELS)) {
        m.setLayoutProperty(POI_LABELS, 'text-font', ['DIN Pro Bold', 'Arial Unicode MS Bold']);
        m.setLayoutProperty(POI_LABELS, 'text-size', [
          'step', ['zoom'], ['step', ['get', 'sizerank'], 19, 5, 13], 17, ['step', ['get', 'sizerank'], 19, 13, 13.5],
        ]);
        m.setPaintProperty(POI_LABELS, 'text-color', [
          'match', ['get', 'class'],
          'food_and_drink', 'hsl(30, 85%, 30%)',
          'park_like', 'hsl(110, 70%, 18%)',
          'education', 'hsl(30, 60%, 22%)',
          'medical', 'hsl(10, 65%, 35%)',
          'sport_and_leisure', 'hsl(210, 65%, 30%)',
          'hsl(340, 12%, 26%)',
        ]);
        m.setPaintProperty(POI_LABELS, 'text-halo-color', '#FFFFFF');
        m.setPaintProperty(POI_LABELS, 'text-halo-width', 1.8);
        m.setPaintProperty(POI_LABELS, 'text-halo-blur', 0);
      }
      const filter = m.getFilter(BASE_LABELS) as unknown[] | undefined;
      if (filter && !JSON.stringify(filter).includes(design.mainStreet.name)) {
        m.setFilter(BASE_LABELS, ['all', filter, ['!', isMain]] as never);
      }
    };
    // isStyleLoaded() is false while tiles are still loading, so also try at
    // the first idle; reapply if the style is ever swapped
    apply();
    m.once('idle', apply);
    m.on('style.load', apply);
    return () => { m.off('idle', apply); m.off('style.load', apply); };
  }, [map, design]);

  if (!map?.getMap().getSource('composite')) return null;

  return (
    <>
      <Layer
        id={`main-street-case${idSuffix}`}
        type="line"
        source="composite"
        source-layer="road"
        beforeId={beforeId}
        filter={isMain as never}
        layout={{ 'line-join': 'round', 'line-cap': 'round' }}
        paint={{
          'line-color': '#31434E',
          'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 12, 5, 14, 11, 16, 22, 18, 52],
        }}
      />
      <Layer
        id={`main-street${idSuffix}`}
        type="line"
        source="composite"
        source-layer="road"
        beforeId={beforeId}
        filter={isMain as never}
        layout={{ 'line-join': 'round', 'line-cap': 'round' }}
        paint={{
          'line-color': '#FFFFFF',
          'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 12, 3, 14, 8, 16, 18, 18, 46],
        }}
      />
      <Source
        id={`main-street-labels${idSuffix}`}
        type="geojson"
        data={{
          type: 'FeatureCollection',
          features: design.mainStreet.labelPoints.map((coordinates) => ({
            type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates },
          })),
        }}
      >
        <Layer
          id={`main-street-label${idSuffix}`}
          type="symbol"
          minzoom={13}
          layout={{
            'text-field': design.mainStreet.label,
            'text-font': ['DIN Pro Bold', 'Arial Unicode MS Bold'],
            'text-size': ['interpolate', ['linear'], ['zoom'], 13, 11, 16, 15, 18, 20],
            'text-letter-spacing': 0.15,
            'text-rotate': design.mainStreet.labelAngle,
            'text-rotation-alignment': 'map',
            'text-allow-overlap': true,
          }}
          paint={{ 'text-color': '#22313A', 'text-halo-color': '#FFFFFF', 'text-halo-width': 2 }}
        />
      </Source>
    </>
  );
}

/** Small "block number" pills beside the main street, shown once zoomed in */
function BlockNumbers({ design }: { design: MapDesign }) {
  const { current: map } = useMap();
  const [zoom, setZoom] = useState(() => map?.getZoom() ?? 0);

  useEffect(() => {
    if (!map) return;
    const onZoom = () => setZoom(map.getZoom());
    onZoom();
    map.on('zoomend', onZoom);
    return () => { map.off('zoomend', onZoom); };
  }, [map]);

  if (zoom < 14.5) return null;
  return (
    <>
      {design.blockNumbers.map(([label, lng, lat]) => (
        <Marker key={label} longitude={lng} latitude={lat} anchor="center" style={{ pointerEvents: 'none', zIndex: 0 }}>
          <span
            className="block rounded-full bg-[#22313A] text-white text-[10px] font-extrabold leading-none px-1.5 py-[3px] border border-white shadow-sm select-none"
            aria-hidden="true"
          >
            {label}
          </span>
        </Marker>
      ))}
    </>
  );
}
