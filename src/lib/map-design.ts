/**
 * Extra map styling for tours that have a custom map design: a highlighted
 * main street, block-number labels along it, bolder major street names and
 * districts drawn on the map that are not stops themselves. Keyed by tenant
 * slug; tours without an entry keep the plain map.
 */
export interface MapDesign {
  /**
   * Street drawn big and white, with its own label. Names are matched as part
   * of the base map's (abbreviated) street name, so 'Carrillo St' also covers
   * 'W Carrillo St' and 'E Carrillo St'.
   */
  mainStreet: {
    name: string;
    label: string;
    /** Where the big label is drawn (clear stretches, away from the stop pins) */
    labelPoints: [number, number][];
    /** Clockwise angle of the street on the map, so the label lies along it */
    labelAngle: number;
  };
  /** Street names drawn bold (matched the same way) */
  majorStreets: string[];
  /** Block-number pills beside the main street: [label, longitude, latitude] */
  blockNumbers: [string, number, number][];
  /** Districts shown on the map until a published neighborhood stop of the same name takes over */
  districts: { name: string; color: string; ring: [number, number][] }[];
  /** Where an area's name is drawn, when the middle of its shape is a poor spot (e.g. right on the main street) */
  labelPoints?: Record<string, [number, number]>;
  /** Where two areas overlap, the overlap gets diagonal lines in the color of the area named first */
  hatchedOverlaps?: [string, string][];
  /** Area overlays draw a dashed edge in their own color (instead of the tour colors) */
  tintedEdges: boolean;
}

const MAP_DESIGNS: Record<string, MapDesign> = {
  // From the client's district map (December 2026)
  'state-street': {
    mainStreet: {
      name: 'State St',
      label: 'STATE STREET',
      // 1500 block, 300 block, and upper State; as on the client's map
      labelPoints: [
        [-119.7104, 34.42777],
        [-119.6916676, 34.4143271],
        [-119.720571, 34.4353367],
      ],
      labelAngle: 41.7,
    },
    majorStreets: [
      'Sola St', 'Victoria St', 'Anapamu St', 'Figueroa St', 'Carrillo St', 'Canon Perdido St',
      'Cañon Perdido St', 'De la Guerra St', 'De La Guerra St', 'Ortega St', 'Cota St', 'Haley St',
      'Gutierrez St', 'Chapala St', 'Anacapa St', 'Garden St', 'Olive St', 'Laguna St',
      'Cabrillo Blvd', 'Milpas St', 'Santa Barbara St', 'Mission St', 'Micheltorena St',
    ],
    blockNumbers: [
      ['1300', -119.7076, 34.423997],
      ['1200', -119.7060828, 34.4227812],
      ['1100', -119.7049842, 34.4219439],
      ['1000', -119.7036195, 34.4210129],
      ['900', -119.7023814, 34.4199455],
      ['800', -119.7010596, 34.4194057],
      ['700', -119.6998644, 34.4183808],
      ['600', -119.6985984, 34.4173718],
      ['500', -119.6972895, 34.4163982],
      ['400', -119.6959591, 34.41546],
    ],
    districts: [
      {
        name: 'Cultural Center',
        color: '#FF45AA',
        ring: [
          [-119.7029328, 34.4204341],
          [-119.7006154, 34.4225581],
          [-119.697032, 34.4197614],
          [-119.6992421, 34.4176196],
        ],
      },
    ],
    // Cultural Center (Chapala to Anacapa) straddles State Street; its State to
    // Anacapa half is shared with the Presidio, so its name goes in the middle
    // of the Chapala half and the shared half is hatched in Presidio teal
    labelPoints: {
      'Cultural Center': [-119.6998941, 34.4190861],
    },
    hatchedOverlaps: [['Presidio Neighborhood', 'Cultural Center']],
    tintedEdges: true,
  },
};

export function mapDesignFor(slug?: string | null): MapDesign | undefined {
  return slug ? MAP_DESIGNS[slug] : undefined;
}

/** Middle of a closed ring (vertex average), where an area's name is drawn by default */
export function ringCenter(ring: number[][]): [number, number] {
  const pts = ring.slice(0, -1);
  return [
    pts.reduce((sum, p) => sum + p[0], 0) / pts.length,
    pts.reduce((sum, p) => sum + p[1], 0) / pts.length,
  ];
}

/** Where an area's name is drawn: the tour's chosen spot, else the middle of its shape */
export function areaLabelPoint(
  name: string | undefined,
  ring: number[][],
  slug?: string | null,
): [number, number] {
  const custom = name ? mapDesignFor(slug)?.labelPoints?.[name.trim()] : undefined;
  return custom ?? ringCenter(ring);
}

/**
 * Pixel offset that puts a bottom-anchored pin just above an area's name.
 * The name is centered on its point and wraps at about 10 capital letters,
 * so a two-line name needs the pin lifted further.
 */
export function areaPinOffset(name: string | undefined): [number, number] {
  let lines = 1;
  let len = 0;
  for (const word of (name || '').trim().split(/\s+/)) {
    if (len && len + 1 + word.length > 10) { lines++; len = word.length; } else len += (len ? 1 : 0) + word.length;
  }
  return [0, -(lines * 8 + 4)];
}
