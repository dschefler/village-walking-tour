'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { SITE_CATEGORIES, HELD_CATEGORIES } from '@/lib/site-categories';

interface Row { [key: string]: string | number | null }
interface Summary {
  totals: { visitors: number; sessions: number; page_views: number; location_views: number; tours_created: number; outbound_clicks: number };
  repeat: { returning: number; new: number };
  daily: Row[];
  countries: Row[];
  regions: Row[];
  languages: Row[];
  language_switches: number;
  locations_viewed: Row[];
  destinations_selected: Row[];
  categories: Row[];
  tours: { created: number; visitors: number; avg_stops: number | null };
  outbound: Row[];
  mobility: Row[];
  mobility_category_views: number;
}
interface Response { org: { name: string; slug: string }; orgs: { name: string; slug: string }[]; days: number; summary: Summary }

const RANGES = [
  { days: 7, label: 'Last 7 days' },
  { days: 30, label: 'Last 30 days' },
  { days: 90, label: 'Last 90 days' },
  { days: 365, label: 'Last 12 months' },
];

const categoryLabel = (key: string) =>
  [...SITE_CATEGORIES, ...HELD_CATEGORIES].find((c) => c.key === key)?.label ?? key;

let countryNames: Intl.DisplayNames | null = null;
const countryName = (code: string) => {
  if (!code || code === 'Unknown') return 'Unknown';
  try {
    countryNames ??= new Intl.DisplayNames(['en'], { type: 'region' });
    return countryNames.of(code) ?? code;
  } catch { return code; }
};

const n = (v: unknown) => Number(v ?? 0).toLocaleString('en-US');
const pct = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : '0%');

function downloadCsv(filename: string, sections: { title: string; head: string[]; rows: (string | number)[][] }[]) {
  const esc = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const text = sections
    .map((s) => [esc(s.title), s.head.map(esc).join(','), ...s.rows.map((r) => r.map(esc).join(','))].join('\n'))
    .join('\n\n');
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</p>
        <p className="text-2xl font-bold mt-1 tabular-nums">{value}</p>
        {note && <p className="text-xs text-muted-foreground mt-0.5">{note}</p>}
      </CardContent>
    </Card>
  );
}

function Table({ head, rows, empty = 'No activity yet in this period.' }: { head: string[]; rows: (string | number)[][]; empty?: string }) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <div className="max-h-96 overflow-auto -mx-2">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-card">
          <tr className="border-b">
            {head.map((h, i) => (
              <th key={h} className={`px-2 py-1.5 font-medium text-muted-foreground ${i === 0 ? 'text-left' : 'text-right'}`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, ri) => (
            <tr key={ri} className="border-b last:border-0">
              {r.map((c, ci) => (
                <td key={ci} className={`px-2 py-1.5 ${ci === 0 ? 'text-left break-all' : 'text-right tabular-nums whitespace-nowrap'}`}>
                  {typeof c === 'number' ? n(c) : c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export default function AnalyticsPage() {
  const [days, setDays] = useState(30);
  const [org, setOrg] = useState<string | null>(null);
  const [data, setData] = useState<Response | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ days: String(days), ...(org ? { org } : {}) });
      const res = await fetch(`/api/admin/analytics?${qs}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load analytics');
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  }, [days, org]);

  useEffect(() => { load(); }, [load]);

  const s = data?.summary;
  const totalVisitors = s?.totals.visitors ?? 0;

  const tables = s ? {
    countries: s.countries.map((r) => [countryName(String(r.country)), Number(r.visitors), pct(Number(r.visitors), totalVisitors)]),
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
  } : null;

  const exportCsv = () => {
    if (!s || !tables || !data) return;
    downloadCsv(`${data.org.slug}-analytics-last-${data.days}-days.csv`, [
      { title: 'Summary', head: ['Metric', 'Value'], rows: [
        ['Visitors', s.totals.visitors], ['New visitors', s.repeat.new], ['Returning visitors', s.repeat.returning],
        ['Visits', s.totals.sessions], ['Pages viewed', s.totals.page_views], ['Location pages viewed', s.totals.location_views],
        ['Custom tours created', s.tours.created], ['Average stops per custom tour', s.tours.avg_stops ?? 0],
        ['Clicks to businesses & partners', s.totals.outbound_clicks], ['Parking / EV / bike category opened', s.mobility_category_views],
      ] },
      { title: 'Visitors by day', head: ['Day', 'Visitors', 'Visits'], rows: tables.daily },
      { title: 'Countries', head: ['Country', 'Visitors', 'Share'], rows: tables.countries },
      { title: 'Cities / states', head: ['Place', 'Visitors'], rows: tables.regions },
      { title: 'Language', head: ['Language', 'Visitors', 'Pages viewed'], rows: tables.languages },
      { title: 'Location pages viewed', head: ['Location', 'Views', 'Visitors'], rows: tables.viewed },
      { title: 'Destinations selected for tours', head: ['Location', 'Times selected', 'Visitors'], rows: tables.selected },
      { title: 'Categories explored', head: ['Category', 'Times opened', 'Visitors'], rows: tables.categories },
      { title: 'Clicks to businesses & partners', head: ['Website', 'From location', 'Clicks', 'Visitors'], rows: tables.outbound },
      { title: 'Parking, bike & EV information', head: ['Location', 'Views', 'Visitors'], rows: tables.mobility },
    ]);
  };

  return (
    <div className="p-8 max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Visitor Analytics</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            {data?.org.name ?? 'Your tour'}: anonymous visitor activity. No names, emails or IP addresses are collected.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {data && data.orgs.length > 1 && (
            <select
              value={data.org.slug}
              onChange={(e) => setOrg(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-2 text-sm"
              aria-label="Tour"
            >
              {data.orgs.map((o) => <option key={o.slug} value={o.slug}>{o.name}</option>)}
            </select>
          )}
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="h-9 rounded-md border border-input bg-background px-2 text-sm"
            aria-label="Date range"
          >
            {RANGES.map((r) => <option key={r.days} value={r.days}>{r.label}</option>)}
          </select>
          <Button variant="outline" size="sm" onClick={load} className="gap-2" disabled={loading}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
          <Button variant="outline" size="sm" onClick={exportCsv} className="gap-2" disabled={!s}>
            <Download className="w-4 h-4" /> Export CSV
          </Button>
        </div>
      </div>

      {error && <p className="text-destructive text-sm">{error}</p>}
      {loading && !s && (
        <div className="py-16 flex justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary" />
        </div>
      )}

      {s && tables && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            <Stat label="Visitors" value={n(s.totals.visitors)} />
            <Stat label="Returning" value={n(s.repeat.returning)} note={`${pct(s.repeat.returning, s.repeat.returning + s.repeat.new)} came back`} />
            <Stat label="Visits" value={n(s.totals.sessions)} note={`${n(s.totals.page_views)} pages viewed`} />
            <Stat label="Custom tours" value={n(s.tours.created)} note={s.tours.avg_stops ? `avg ${s.tours.avg_stops} stops` : undefined} />
            <Stat label="Business clicks" value={n(s.totals.outbound_clicks)} />
            <Stat
              label="Spanish"
              value={pct(Number(s.languages.find((l) => l.locale === 'es')?.visitors ?? 0), totalVisitors)}
              note={`${n(s.languages.find((l) => l.locale === 'es')?.visitors ?? 0)} visitors`}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Section title="Where visitors are from" description="Approximate, based on network location">
              <Table head={['Country', 'Visitors', 'Share']} rows={tables.countries} />
            </Section>
            <Section title="Cities and states" description="Top 50">
              <Table head={['Place', 'Visitors']} rows={tables.regions} />
            </Section>

            <Section title="Locations viewed" description="Location pages opened">
              <Table head={['Location', 'Views', 'Visitors']} rows={tables.viewed} />
            </Section>
            <Section title="Destinations selected" description='Stops added with "Add to Tour" or picked on Create Your Tour'>
              <Table head={['Location', 'Selected', 'Visitors']} rows={tables.selected} />
            </Section>

            <Section title="Categories explored" description="Category filters opened on the locations list">
              <Table head={['Category', 'Opened', 'Visitors']} rows={tables.categories} />
            </Section>
            <Section title="English and Spanish" description={`Language switched ${n(s.language_switches)} times`}>
              <Table head={['Language', 'Visitors', 'Pages viewed']} rows={tables.languages} />
            </Section>

            <Section title="Clicks to businesses and partners" description="Links that leave the app: websites, phone, email">
              <Table head={['Website', 'From', 'Clicks', 'Visitors']} rows={tables.outbound} />
            </Section>
            <Section
              title="Parking, bike share and EV charging"
              description={`Category opened ${n(s.mobility_category_views)} times · location pages viewed below`}
            >
              <Table head={['Location', 'Views', 'Visitors']} rows={tables.mobility} />
            </Section>

            <Section title="Visitors by day">
              <Table head={['Day', 'Visitors', 'Visits']} rows={[...tables.daily].reverse()} />
            </Section>
          </div>
        </>
      )}
    </div>
  );
}
