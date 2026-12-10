/**
 * Exact outlines for neighborhood stops whose boundary is known street by
 * street. Areas listed here are drawn as this polygon instead of the default
 * circle around the pin. Keyed by site id; corners are [longitude, latitude]
 * from OpenStreetMap street intersections.
 */
const AREA_SHAPES: Record<string, [number, number][]> = {
  // Presidio Neighborhood — from the client's district map (December 2026)
  '1da0313f-071c-4a6d-9985-c07f17161fc8': [
    [-119.7018878, 34.4214342],
    [-119.6985812, 34.4246892],
    [-119.6947854, 34.4218218],
    [-119.6981671, 34.4186604],
  ],
  // Haley Corridor — from the client's district map (December 2026)
  '14fc2ecb-c844-4958-8d5c-88944f1bf7ee': [
    [-119.6962166, 34.4172833],
    [-119.6860027, 34.4268008],
    [-119.6853611, 34.4263406],
    [-119.6840565, 34.4253884],
    [-119.6942425, 34.4158849],
  ],
  // The Funk Zone — from the client's district map (December 2026)
  'ee7f7fde-82c9-45c9-974a-34266f67a27e': [
    [-119.6927104, 34.4149095],
    [-119.6893458, 34.4177294],
    [-119.6867323, 34.414012],
    [-119.6891077, 34.4120577],
  ],
  // Santa Barbara Farmers Market — a cross of closed streets about 30 m wide:
  // State from Cañon Perdido to Figueroa (900–1000 blocks) and Carrillo from
  // Chapala to Anacapa (00 W. and 00 E. blocks)
  'b014dc05-c5d1-4a16-a7a3-c5394db28712': [
    [-119.7021288, 34.4214652],
    [-119.7031423, 34.4204854], // Carrillo at Chapala
    [-119.7028957, 34.4203086],
    [-119.7018848, 34.421286],
    [-119.7007103, 34.4204219], // State at Cañon Perdido
    [-119.7004931, 34.4206231],
    [-119.7016704, 34.4214894],
    [-119.7006303, 34.4224573], // Carrillo at Anacapa
    [-119.7008769, 34.4226341],
    [-119.7019144, 34.4216686],
    [-119.7030824, 34.4225252], // State at Figueroa
    [-119.7032996, 34.422324],
  ],
  // Old Town — the 400 to 600 blocks, from the client's district map (December 2026)
  '433cbf0c-60b5-4859-9395-5068e71a69a5': [
    [-119.6992421, 34.4176196],
    [-119.697032, 34.4197614],
    [-119.6931481, 34.4169293],
    [-119.6953583, 34.4148051],
  ],
  // Arts District — from the client's district map (December 2026)
  '772b4346-a2b0-4a77-aa81-ee176791bce8': [
    [-119.7082264, 34.4242042],
    [-119.7059991, 34.4263158],
    [-119.7011003, 34.4226325],
    [-119.7031753, 34.4205084],
  ],
  // Cultural Center — from the client's district map (December 2026)
  '4384a30e-0491-4055-83f4-cf658ca5fa11': [
    [-119.7029328, 34.4204341],
    [-119.7006154, 34.4225581],
    [-119.697032, 34.4197614],
    [-119.6992421, 34.4176196],
  ],
  // Stearns Wharf — the whole pier, traced from OpenStreetMap way 37312248
  '52f42fc1-f5c9-47c3-8216-83ab207cee2b': [
    [-119.6870921, 34.4107032],
    [-119.6871122, 34.4106824],
    [-119.6869941, 34.4106048],
    [-119.6870875, 34.410508],
    [-119.6859507, 34.4097611],
    [-119.6859182, 34.4097948],
    [-119.6857463, 34.4097759],
    [-119.6854547, 34.4092728],
    [-119.6855493, 34.4092355],
    [-119.6854701, 34.4090988],
    [-119.685412, 34.4090827],
    [-119.685276, 34.4088362],
    [-119.6851996, 34.4088134],
    [-119.685092, 34.4086318],
    [-119.6851113, 34.4080262],
    [-119.6848385, 34.4080203],
    [-119.6848088, 34.4089492],
    [-119.685915, 34.41096],
    [-119.6860347, 34.4109151],
    [-119.6856493, 34.4102145],
    [-119.6859288, 34.4101098],
    [-119.6865745, 34.4105334],
    [-119.6865945, 34.4105127],
    [-119.6887965, 34.4119576],
    [-119.6888767, 34.4118744],
  ],
};

/** The area's outline as a closed GeoJSON ring, or null to fall back to a circle */
export function getAreaShape(siteId: string): [number, number][] | null {
  const corners = AREA_SHAPES[siteId];
  return corners ? [...corners, corners[0]] : null;
}

/**
 * Each neighborhood gets its own tint so neighboring areas can be told apart.
 * Known areas are pinned to a color; any new area picks one from its id.
 */
const AREA_TINTS = ['#F59E0B', '#10B981', '#8B5CF6', '#EC4899', '#06B6D4', '#EF4444', '#84CC16', '#6366F1'];
const AREA_TINT_BY_ID: Record<string, string> = {
  '1da0313f-071c-4a6d-9985-c07f17161fc8': '#247D83', // Presidio Neighborhood — teal (client's district map)
  '14fc2ecb-c844-4958-8d5c-88944f1bf7ee': '#4BA98B', // Haley Corridor — green (client's district map)
  'ee7f7fde-82c9-45c9-974a-34266f67a27e': '#9C84CF', // The Funk Zone — lavender (client's district map)
  'b014dc05-c5d1-4a16-a7a3-c5394db28712': '#EC4899', // Farmers Market — pink
  '52f42fc1-f5c9-47c3-8216-83ab207cee2b': '#3498C6', // Stearns Wharf — blue (client's district map)
  '772b4346-a2b0-4a77-aa81-ee176791bce8': '#FFEB42', // Arts District — yellow (client's district map)
  '4384a30e-0491-4055-83f4-cf658ca5fa11': '#FF45AA', // Cultural Center — pink (client's district map)
  '433cbf0c-60b5-4859-9395-5068e71a69a5': '#E28D67', // Old Town — terracotta (client's district map)
};

export function getAreaTint(siteId: string): string {
  if (AREA_TINT_BY_ID[siteId]) return AREA_TINT_BY_ID[siteId];
  let hash = 0;
  for (const ch of siteId) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return AREA_TINTS[hash % AREA_TINTS.length];
}
