import { NextRequest, NextResponse } from 'next/server';
import { createClient, createServiceClient } from '@/lib/supabase/server';
import { termsFor } from '@/lib/terms';

// Records one click-through acceptance of a tour's Terms: date and time (server
// clock), Terms version, the anonymous browser id, and the signed-in account if any.
export async function POST(request: NextRequest) {
  let body: { org?: unknown; visitor_id?: unknown; version?: unknown; locale?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Bad request' }, { status: 400 }); }

  const org = typeof body.org === 'string' ? body.org : '';
  const visitor = typeof body.visitor_id === 'string' ? body.visitor_id.slice(0, 100) : '';
  const version = typeof body.version === 'string' ? body.version : '';
  const terms = termsFor(org);
  if (!terms || !visitor || version !== terms.version) {
    return NextResponse.json({ error: 'Bad request' }, { status: 400 });
  }

  const service = createServiceClient();
  const { data: orgRow } = await service.from('organizations').select('id').eq('slug', org).single();
  if (!orgRow) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  let userId: string | null = null;
  try {
    const { data: { user } } = await createClient().auth.getUser();
    userId = user?.id ?? null;
  } catch { /* anonymous */ }

  const { error } = await service.from('terms_acceptances').insert({
    organization_id: orgRow.id,
    visitor_id: visitor,
    user_id: userId,
    terms_version: version,
    locale: typeof body.locale === 'string' ? body.locale.slice(0, 10) : null,
    user_agent: request.headers.get('user-agent')?.slice(0, 300) ?? null,
  });
  if (error) {
    console.error('terms acceptance insert failed:', error.message);
    return NextResponse.json({ error: 'Could not record acceptance' }, { status: 500 });
  }
  return new NextResponse(null, { status: 204 });
}
