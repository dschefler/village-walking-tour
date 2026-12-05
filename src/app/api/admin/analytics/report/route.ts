import { NextRequest, NextResponse } from 'next/server';
import { analyticsOrgsFor } from '@/lib/analytics-auth';
import { EMAIL_RE } from '@/lib/analytics-report';
import { previousMonth, sendAnalyticsReport } from '@/lib/analytics-email';

// Monthly email report settings for a tour: GET recipients, PUT to change them, POST to send last month's report now.

async function load(req: NextRequest, slug: string | null) {
  const access = await analyticsOrgsFor(slug);
  if ('error' in access) return { res: NextResponse.json({ error: access.error }, { status: access.status }) };
  const { data: org, error } = await access.service
    .from('organizations')
    .select('id, name, slug, app_name, analytics_report_emails, analytics_report_last_month')
    .eq('id', access.org.id)
    .single();
  if (error || !org) {
    const missing = error && /analytics_report/.test(error.message);
    return { res: NextResponse.json({ error: missing ? 'Run migration 025_analytics_report_emails.sql in Supabase first.' : 'Tour not found' }, { status: 500 }) };
  }
  return { org, service: access.service };
}

export async function GET(req: NextRequest) {
  const r = await load(req, req.nextUrl.searchParams.get('org'));
  if ('res' in r) return r.res;
  return NextResponse.json({
    emails: r.org.analytics_report_emails ?? [],
    lastMonth: r.org.analytics_report_last_month,
    nextPeriod: previousMonth().label,
  });
}

export async function PUT(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const r = await load(req, req.nextUrl.searchParams.get('org'));
  if ('res' in r) return r.res;
  const raw: unknown[] = Array.isArray(body.emails) ? body.emails : [];
  const emails = Array.from(new Set(raw.map((e) => String(e).trim().toLowerCase()).filter(Boolean)));
  const bad = emails.filter((e) => !EMAIL_RE.test(e));
  if (bad.length) return NextResponse.json({ error: `Not a valid email: ${bad.join(', ')}` }, { status: 400 });
  if (emails.length > 20) return NextResponse.json({ error: 'Up to 20 recipients' }, { status: 400 });
  const { error } = await r.service.from('organizations').update({ analytics_report_emails: emails }).eq('id', r.org.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ emails });
}

export async function POST(req: NextRequest) {
  const r = await load(req, req.nextUrl.searchParams.get('org'));
  if ('res' in r) return r.res;
  const period = previousMonth();
  try {
    const sentTo = await sendAnalyticsReport(r.service, r.org, r.org.analytics_report_emails ?? [], period);
    return NextResponse.json({ sentTo, period: period.label });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Send failed';
    console.error('analytics report send failed:', err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
