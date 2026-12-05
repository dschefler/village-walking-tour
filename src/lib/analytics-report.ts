// Shared by the admin Analytics page (CSV download) and the monthly email report.
import { SITE_CATEGORIES, HELD_CATEGORIES } from '@/lib/site-categories';

export interface AnalyticsRow { [key: string]: string | number | null }
export interface AnalyticsSummary {
  totals: { visitors: number; sessions: number; page_views: number; location_views: number; tours_created: number; outbound_clicks: number };
  repeat: { returning: number; new: number };
  daily: AnalyticsRow[];
  countries: AnalyticsRow[];
  regions: AnalyticsRow[];
  languages: AnalyticsRow[];
  language_switches: number;
  locations_viewed: AnalyticsRow[];
  destinations_selected: AnalyticsRow[];
  categories: AnalyticsRow[];
  tours: { created: number; visitors: number; avg_stops: number | null };
  outbound: AnalyticsRow[];
  mobility: AnalyticsRow[];
  mobility_category_views: number;
}

export const categoryLabel = (key: string) =>
  [...SITE_CATEGORIES, ...HELD_CATEGORIES].find((c) => c.key === key)?.label ?? key;

let countryNames: Intl.DisplayNames | null = null;
export const countryName = (code: string) => {
  if (!code || code === 'Unknown') return 'Unknown';
  try {
    countryNames ??= new Intl.DisplayNames(['en'], { type: 'region' });
    return countryNames.of(code) ?? code;
  } catch { return code; }
};

export const pct = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : '0%');

export function spanishVisitors(s: AnalyticsSummary): number {
  return Number(s.languages.find((l) => l.locale === 'es')?.visitors ?? 0);
}

/** The tables shown on the Analytics page, as plain rows */
export function reportTables(s: AnalyticsSummary) {
  const total = s.totals.visitors;
  return {
    countries: s.countries.map((r) => [countryName(String(r.country)), Number(r.visitors), pct(Number(r.visitors), total)]),
    regions: s.regions.map((r) => [
      [r.city, r.region, r.country === 'Unknown' ? '' : r.country].filter(Boolean).join(', ') || 'Unknown',
      Number(r.visitors),
    ]),
    languages: s.languages.map((r) => [r.locale === 'es' ? 'Spanish' : 'English', Number(r.visitors), Number(r.page_views)]),
    viewed: s.locations_viewed.map((r) => [String(r.name), Number(r.views), Number(r.visitors)]),
    selected: s.destinations_selected.map((r) => [String(r.name), Number(r.times), Number(r.visitors)]),
    categories: s.categories.map((r) => [categoryLabel(String(r.category)), Number(r.views), Number(r.visitors)]),
    outbound: s.outbound.map((r) => [String(r.domain || r.url), String(r.from || '—'), Number(r.clicks), Number(r.visitors)]),
    mobility: s.mobility.map((r) => [String(r.name), Number(r.views), Number(r.visitors)]),
    daily: s.daily.map((r) => [String(r.day), Number(r.visitors), Number(r.sessions)]),
  };
}

/** Everything on the Analytics page as one CSV (sections separated by a blank line) */
export function reportCsv(s: AnalyticsSummary, periodLabel: string): string {
  const t = reportTables(s);
  const sections: { title: string; head: string[]; rows: (string | number)[][] }[] = [
    { title: `Summary (${periodLabel})`, head: ['Metric', 'Value'], rows: [
      ['Visitors', s.totals.visitors], ['New visitors', s.repeat.new], ['Returning visitors', s.repeat.returning],
      ['Visits', s.totals.sessions], ['Pages viewed', s.totals.page_views], ['Location pages viewed', s.totals.location_views],
      ['Custom tours created', s.tours.created], ['Average stops per custom tour', s.tours.avg_stops ?? 0],
      ['Spanish visitors', spanishVisitors(s)], ['Language switches', s.language_switches],
      ['Clicks to businesses & partners', s.totals.outbound_clicks], ['Parking / EV / bike category opened', s.mobility_category_views],
    ] },
    { title: 'Visitors by day', head: ['Day', 'Visitors', 'Visits'], rows: t.daily },
    { title: 'Countries', head: ['Country', 'Visitors', 'Share'], rows: t.countries },
    { title: 'Cities / states', head: ['Place', 'Visitors'], rows: t.regions },
    { title: 'Language', head: ['Language', 'Visitors', 'Pages viewed'], rows: t.languages },
    { title: 'Location pages viewed', head: ['Location', 'Views', 'Visitors'], rows: t.viewed },
    { title: 'Destinations selected for tours', head: ['Location', 'Times selected', 'Visitors'], rows: t.selected },
    { title: 'Categories explored', head: ['Category', 'Times opened', 'Visitors'], rows: t.categories },
    { title: 'Clicks to businesses & partners', head: ['Website', 'From location', 'Clicks', 'Visitors'], rows: t.outbound },
    { title: 'Parking, bike & EV information', head: ['Location', 'Views', 'Visitors'], rows: t.mobility },
  ];
  const esc = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return sections
    .map((sec) => [esc(sec.title), sec.head.map(esc).join(','), ...sec.rows.map((r) => r.map(esc).join(','))].join('\n'))
    .join('\n\n');
}

export const EMAIL_RE = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
