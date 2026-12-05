// Monthly visitor-analytics email (server only). Sent by the Vercel cron on the
// 1st of each month and by the "Send now" button on the admin Analytics page.
import type { SupabaseClient } from '@supabase/supabase-js';
import { reportCsv, reportTables, spanishVisitors, pct, type AnalyticsSummary } from '@/lib/analytics-report';

export const REPORT_TZ = 'America/Los_Angeles';

function tzOffsetMinutes(at: Date): number {
  const name = new Intl.DateTimeFormat('en-US', { timeZone: REPORT_TZ, timeZoneName: 'longOffset' })
    .formatToParts(at).find((p) => p.type === 'timeZoneName')?.value ?? 'GMT';
  const m = name.match(/GMT([+-])(\d{2}):?(\d{2})?/);
  if (!m) return 0;
  return (m[1] === '-' ? -1 : 1) * (parseInt(m[2], 10) * 60 + parseInt(m[3] || '0', 10));
}

/** Midnight on the 1st of a month in Santa Barbara time, as a UTC instant */
function monthStart(year: number, month: number): Date {
  const noon = new Date(Date.UTC(year, month - 1, 1, 12));
  return new Date(Date.UTC(year, month - 1, 1) - tzOffsetMinutes(noon) * 60000);
}

/** The month before `now` (in Santa Barbara time): key like "2026-11", date range, and label */
export function previousMonth(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: REPORT_TZ, year: 'numeric', month: 'numeric' }).formatToParts(now);
  let year = Number(parts.find((p) => p.type === 'year')!.value);
  let month = Number(parts.find((p) => p.type === 'month')!.value) - 1;
  if (month === 0) { month = 12; year -= 1; }
  return monthRange(year, month);
}

export function monthRange(year: number, month: number) {
  const from = monthStart(year, month);
  const to = month === 12 ? monthStart(year + 1, 1) : monthStart(year, month + 1);
  const label = new Date(Date.UTC(year, month - 1, 15)).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return { key: `${year}-${String(month).padStart(2, '0')}`, from, to, label };
}

interface ReportOrg { id: string; name: string; slug: string; app_name?: string | null; custom_domain?: string | null }

const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

function emailHtml(org: ReportOrg, label: string, s: AnalyticsSummary): string {
  const t = reportTables(s);
  const stat = (k: string, v: string) =>
    `<tr><td style="padding:6px 12px 6px 0;color:#555">${k}</td><td style="padding:6px 0;font-weight:600;text-align:right">${v}</td></tr>`;
  const top = (title: string, rows: (string | number)[][], cols: number) => rows.length === 0 ? '' : `
    <h3 style="font-size:15px;margin:22px 0 6px">${title}</h3>
    <table style="border-collapse:collapse;width:100%;font-size:14px">${rows.slice(0, 5).map((r) =>
      `<tr><td style="padding:4px 12px 4px 0;border-bottom:1px solid #eee">${escapeHtml(String(r[0]))}</td><td style="padding:4px 0;border-bottom:1px solid #eee;text-align:right">${Number(r[cols]).toLocaleString('en-US')}</td></tr>`).join('')}
    </table>`;
  const n = (v: number) => v.toLocaleString('en-US');
  return `<div style="font-family:Arial,Helvetica,sans-serif;color:#111;max-width:560px">
  <h2 style="margin:0 0 4px">${escapeHtml(org.app_name || org.name)} visitor report</h2>
  <p style="margin:0 0 16px;color:#555">${label}. The full report is attached as a spreadsheet (CSV).</p>
  <table style="border-collapse:collapse;font-size:14px;min-width:300px">
    ${stat('Visitors', n(s.totals.visitors))}
    ${stat('Returning visitors', `${n(s.repeat.returning)} (${pct(s.repeat.returning, s.repeat.returning + s.repeat.new)})`)}
    ${stat('Visits', n(s.totals.sessions))}
    ${stat('Location pages viewed', n(s.totals.location_views))}
    ${stat('Custom tours created', n(s.tours.created))}
    ${stat('Spanish-language visitors', `${n(spanishVisitors(s))} (${pct(spanishVisitors(s), s.totals.visitors)})`)}
    ${stat('Clicks to businesses &amp; partners', n(s.totals.outbound_clicks))}
    ${stat('Parking / bike / EV info viewed', n(s.mobility.reduce((a, r) => a + Number(r.views), 0)))}
  </table>
  ${top('Top locations viewed', t.viewed, 1)}
  ${top('Top destinations selected', t.selected, 1)}
  ${top('Top categories explored', t.categories, 1)}
  ${top('Where visitors are from', t.countries, 1)}
  ${top('Top business &amp; partner links', t.outbound.map((r) => [r[0], r[2]]), 1)}
  <p style="margin-top:24px;font-size:12px;color:#888">Anonymous visitor data: no names, emails or IP addresses are collected.</p>
</div>`;
}

/**
 * Builds and emails one month's report. Returns the recipients it went to.
 * Throws with a readable message when email isn't configured or the send fails.
 */
export async function sendAnalyticsReport(
  service: SupabaseClient,
  org: ReportOrg,
  recipients: string[],
  period: { key: string; from: Date; to: Date; label: string }
): Promise<string[]> {
  const apiKey = process.env.SENDGRID_API_KEY?.trim().replace(/^["']|["']$/g, '');
  const fromEmail = process.env.SENDGRID_FROM_EMAIL?.trim();
  if (!apiKey || !fromEmail) throw new Error('Email is not set up: SENDGRID_API_KEY and SENDGRID_FROM_EMAIL must be set in Vercel.');
  if (recipients.length === 0) throw new Error('No recipients are set for the monthly report.');

  const { data, error } = await service.rpc('analytics_summary', {
    p_org: org.id, p_from: period.from.toISOString(), p_to: period.to.toISOString(), p_tz: REPORT_TZ,
  });
  if (error) throw new Error(error.message);
  const summary = data as AnalyticsSummary;

  const sgMail = (await import('@sendgrid/mail')).default;
  sgMail.setApiKey(apiKey);
  try {
  await sgMail.send({
    to: recipients,
    from: { email: fromEmail, name: org.app_name || org.name },
    subject: `${org.app_name || org.name} visitor report: ${period.label}`,
    html: emailHtml(org, period.label, summary),
    text: `${org.app_name || org.name} visitor report for ${period.label}.\n\nVisitors: ${summary.totals.visitors}\nCustom tours created: ${summary.tours.created}\nClicks to businesses & partners: ${summary.totals.outbound_clicks}\n\nThe full report is attached as a CSV spreadsheet.`,
    attachments: [{
      content: Buffer.from(reportCsv(summary, period.label), 'utf8').toString('base64'),
      filename: `${org.slug}-visitor-report-${period.key}.csv`,
      type: 'text/csv',
      disposition: 'attachment',
    }],
    // Recipients see only their own address
    isMultiple: true,
  });
  } catch (err) {
    const e = err as { code?: number; response?: { body?: { errors?: { message?: string }[] } } };
    const detail = e.response?.body?.errors?.map((x) => x.message).filter(Boolean).join('; ');
    if (e.code === 401) throw new Error('SendGrid rejected the API key (SENDGRID_API_KEY). Check the key in Vercel Production and redeploy.');
    if (e.code === 403) throw new Error(`SendGrid refused to send${detail ? `: ${detail}` : ''}. The From address (${fromEmail}) must be a verified sender in SendGrid.`);
    throw new Error(`SendGrid error${e.code ? ` ${e.code}` : ''}${detail ? `: ${detail}` : ''}`);
  }
  return recipients;
}
