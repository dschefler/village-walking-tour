import { createClient, createServiceClient } from '@/lib/supabase/server';

export interface AnalyticsOrg { id: string; name: string; slug: string }

/**
 * Tours the signed-in user may see analytics for: their own, or every tour for a
 * platform admin. Picks `wanted` (a slug) when allowed.
 */
export async function analyticsOrgsFor(wanted: string | null) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Unauthorized', status: 401 as const };

  const service = createServiceClient();
  const [{ data: profile }, { data: memberships }] = await Promise.all([
    service.from('user_profiles').select('role').eq('id', user.id).maybeSingle(),
    service.from('organization_members').select('organization:organizations(id, name, slug)').eq('user_id', user.id),
  ]);

  let orgs: AnalyticsOrg[] = (memberships ?? []).map((m) => m.organization as unknown as AnalyticsOrg).filter(Boolean);
  if (profile?.role === 'admin') {
    const { data } = await service.from('organizations').select('id, name, slug').order('name');
    orgs = data ?? orgs;
  }
  if (orgs.length === 0) return { error: 'No tour found for this account', status: 404 as const };

  const org = orgs.find((o) => o.slug === wanted) ?? orgs.find((o) => o.slug === 'state-street') ?? orgs[0];
  return { org, orgs, service };
}
