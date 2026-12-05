import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';

// Records anonymous visitor events from public tours (see src/lib/analytics.ts).
// Location comes from Vercel's request geolocation; the IP itself is never stored.

const EVENTS = new Set(['page_view', 'location_view', 'category_view', 'stop_added', 'tour_created', 'outbound_click', 'language_switch']);
const BOT_UA = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|pingdom|uptime/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const orgIds = new Map<string, string | null>();

function header(req: NextRequest, name: string): string | null {
  const v = req.headers.get(name);
  if (!v) return null;
  try { return decodeURIComponent(v).slice(0, 80); } catch { return v.slice(0, 80); }
}

export async function POST(req: NextRequest) {
  if (BOT_UA.test(req.headers.get('user-agent') || '')) return new NextResponse(null, { status: 204 });

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return new NextResponse(null, { status: 400 }); }

  const org = typeof body.org === 'string' ? body.org.slice(0, 64) : '';
  const event = typeof body.event === 'string' ? body.event : '';
  const visitor = typeof body.visitor_id === 'string' ? body.visitor_id.slice(0, 64) : '';
  const session = typeof body.session_id === 'string' ? body.session_id.slice(0, 64) : '';
  if (!org || !EVENTS.has(event) || !visitor || !session) return new NextResponse(null, { status: 400 });

  const supabase = createServiceClient();

  if (!orgIds.has(org)) {
    const { data } = await supabase.from('organizations').select('id').eq('slug', org).maybeSingle();
    orgIds.set(org, data?.id ?? null);
  }
  const organizationId = orgIds.get(org);
  if (!organizationId) return new NextResponse(null, { status: 404 });

  const props = body.props && typeof body.props === 'object' && !Array.isArray(body.props) ? body.props : {};
  if (JSON.stringify(props).length > 4000) return new NextResponse(null, { status: 413 });
  const siteId = typeof body.site_id === 'string' && UUID.test(body.site_id) ? body.site_id : null;
  const locale = body.locale === 'es' ? 'es' : 'en';

  const { error } = await supabase.from('analytics_events').insert({
    organization_id: organizationId,
    visitor_id: visitor,
    session_id: session,
    event,
    site_id: siteId,
    props,
    locale,
    country: header(req, 'x-vercel-ip-country'),
    region: header(req, 'x-vercel-ip-country-region'),
    city: header(req, 'x-vercel-ip-city'),
    path: typeof body.path === 'string' ? body.path.slice(0, 300) : null,
  });
  if (error) console.error('analytics insert failed:', error.message);

  return new NextResponse(null, { status: 204 });
}
