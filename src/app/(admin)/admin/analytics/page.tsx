'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { reportTables, reportCsv, pct, type AnalyticsSummary as Summary } from '@/lib/analytics-report';
import { ReportEmailSettings } from '@/components/admin/ReportEmailSettings';

interface Response { org: { name: string; slug: string }; orgs: { name: string; slug: string }[]; days: number; summary: Summary }

const RANGES = [
  { days: 7, label: 'Last 7 days' },
  { days: 30, label: 'Last 30 days' },
  { days: 90, label: 'Last 90 days' },
  { days: 365, label: 'Last 12 months' },
];

const n = (v: unknown) => Number(v ?? 0).toLocaleString('en-US');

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

  const tables = s ? reportTables(s) : null;

  const exportCsv = () => {
    if (!s || !data) return;
    const label = RANGES.find((r) => r.days === data.days)?.label ?? `Last ${data.days} days`;
    const url = URL.createObjectURL(new Blob([reportCsv(s, label)], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${data.org.slug}-analytics-last-${data.days}-days.csv`;
    a.click();
    URL.revokeObjectURL(url);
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

            {data && <ReportEmailSettings orgSlug={data.org.slug} />}
            <Section title="Visitors by day">
              <Table head={['Day', 'Visitors', 'Visits']} rows={[...tables.daily].reverse()} />
            </Section>
          </div>
        </>
      )}
    </div>
  );
}
