import { NextRequest, NextResponse } from 'next/server';
import { createClient, createServiceClient } from '@/lib/supabase/server';

// Visitor analytics for the signed-in user's tour. Platform admins can pick any tour with ?org=<slug>.
export async function GET(req: NextRequest) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const service = createServiceClient();
  const [{ data: profile }, { data: memberships }] = await Promise.all([
    service.from('user_profiles').select('role').eq('id', user.id).maybeSingle(),
    service.from('organization_members').select('organization:organizations(id, name, slug)').eq('user_id', user.id),
  ]);
  const isPlatformAdmin = profile?.role === 'admin';

  type Org = { id: string; name: string; slug: string };
  let orgs: Org[] = (memberships ?? []).map((m) => m.organization as unknown as Org).filter(Boolean);
  if (isPlatformAdmin) {
    const { data } = await service.from('organizations').select('id, name, slug').order('name');
    orgs = data ?? orgs;
  }
  if (orgs.length === 0) return NextResponse.json({ error: 'No tour found for this account' }, { status: 404 });

  const wanted = req.nextUrl.searchParams.get('org');
  const org = orgs.find((o) => o.slug === wanted) ?? orgs.find((o) => o.slug === 'state-street') ?? orgs[0];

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
    const missing = /analytics_summary|analytics_events/.test(error.message);
    return NextResponse.json(
      { error: missing ? 'Analytics is not set up yet: run migration 024_analytics.sql in Supabase.' : error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({ org, orgs: orgs.map(({ name, slug }) => ({ name, slug })), days, summary: data });
}
