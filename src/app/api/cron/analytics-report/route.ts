import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { previousMonth, sendAnalyticsReport } from '@/lib/analytics-email';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Runs on the 1st of each month (vercel.json). Emails last month's visitor report to
// every tour that has recipients set. Each tour gets a given month only once, so a
// repeated or stray request can't send duplicates.
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const authorized = secret
    ? req.headers.get('authorization') === `Bearer ${secret}`
    : (req.headers.get('user-agent') || '').startsWith('vercel-cron');
  if (!authorized) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const service = createServiceClient();
  const period = previousMonth();
  const { data: orgs, error } = await service
    .from('organizations')
    .select('id, name, slug, app_name, analytics_report_emails, analytics_report_last_month')
    .neq('analytics_report_emails', '{}');
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const results: Record<string, string> = {};
  for (const org of orgs ?? []) {
    if (org.analytics_report_last_month === period.key) { results[org.slug] = 'already sent'; continue; }
    // Claim the month first so overlapping runs can't both send
    const { data: claimed } = await service
      .from('organizations')
      .update({ analytics_report_last_month: period.key })
      .eq('id', org.id)
      .or(`analytics_report_last_month.is.null,analytics_report_last_month.neq.${period.key}`)
      .select('id');
    if (!claimed?.length) { results[org.slug] = 'already sent'; continue; }
    try {
      const sent = await sendAnalyticsReport(service, org, org.analytics_report_emails, period);
      results[org.slug] = `sent to ${sent.length}`;
    } catch (err) {
      // Release the claim so the next run can retry
      await service.from('organizations').update({ analytics_report_last_month: org.analytics_report_last_month }).eq('id', org.id);
      results[org.slug] = `failed: ${err instanceof Error ? err.message : 'unknown error'}`;
      console.error(`analytics report for ${org.slug} failed:`, err);
    }
  }
  return NextResponse.json({ period: period.label, results });
}
