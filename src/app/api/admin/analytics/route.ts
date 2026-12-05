import { NextRequest, NextResponse } from 'next/server';
import { analyticsOrgsFor } from '@/lib/analytics-auth';

// Visitor analytics for the signed-in user's tour. Platform admins can pick any tour with ?org=<slug>.
export async function GET(req: NextRequest) {
  const access = await analyticsOrgsFor(req.nextUrl.searchParams.get('org'));
  if ('error' in access) return NextResponse.json({ error: access.error }, { status: access.status });
  const { org, orgs, service } = access;

  const days = Math.min(Math.max(parseInt(req.nextUrl.searchParams.get('days') || '30', 10) || 30, 1), 730);
  const to = new Date();
  const from = new Date(to.getTime() - days * 24 * 60 * 60 * 1000);

  const { data, error } = await service.rpc('analytics_summary', {
    p_org: org.id,
    p_from: from.toISOString(),
    p_to: to.toISOString(),
    p_tz: 'America/Los_Angeles',
  });
  if (error) {
    const missing = /analytics_summary|visitor_events/.test(error.message);
    return NextResponse.json(
      { error: missing ? 'Analytics is not set up yet: run migration 024_analytics.sql in Supabase.' : error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ org, orgs: orgs.map(({ name, slug }) => ({ name, slug })), days, summary: data });
}
