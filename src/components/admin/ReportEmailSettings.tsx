'use client';

import { useEffect, useState } from 'react';
import { Mail, Plus, X, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { EMAIL_RE } from '@/lib/analytics-report';

interface Settings { emails: string[]; lastMonth: string | null; nextPeriod: string }

/** Who receives the monthly analytics email, with add/remove and a "send now" button */
export function ReportEmailSettings({ orgSlug }: { orgSlug: string }) {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [emails, setEmails] = useState<string[]>([]);
  const [draft, setDraft] = useState('');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState<'save' | 'send' | null>(null);
  const [confirmSend, setConfirmSend] = useState(false);

  const api = `/api/admin/analytics/report?org=${encodeURIComponent(orgSlug)}`;

  useEffect(() => {
    let cancelled = false;
    fetch(api).then(async (res) => {
      const json = await res.json();
      if (cancelled) return;
      if (!res.ok) { setMessage({ ok: false, text: json.error || 'Could not load email settings' }); return; }
      setSettings(json);
      setEmails(json.emails);
    });
    return () => { cancelled = true; };
  }, [api]);

  const dirty = settings !== null && emails.join(',') !== settings.emails.join(',');

  const add = () => {
    const parts = draft.split(/[\s,;]+/).map((e) => e.trim().toLowerCase()).filter(Boolean);
    const bad = parts.filter((e) => !EMAIL_RE.test(e));
    if (bad.length) { setMessage({ ok: false, text: `Not a valid email: ${bad.join(', ')}` }); return; }
    setEmails((prev) => Array.from(new Set([...prev, ...parts])));
    setDraft('');
    setMessage(null);
  };

  const save = async () => {
    setBusy('save');
    setMessage(null);
    const res = await fetch(api, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ emails }) });
    const json = await res.json();
    setBusy(null);
    if (!res.ok) { setMessage({ ok: false, text: json.error || 'Save failed' }); return; }
    setSettings((s) => (s ? { ...s, emails: json.emails } : s));
    setEmails(json.emails);
    setMessage({ ok: true, text: 'Recipients saved.' });
  };

  const send = async () => {
    setConfirmSend(false);
    setBusy('send');
    setMessage(null);
    const res = await fetch(api, { method: 'POST' });
    const json = await res.json();
    setBusy(null);
    if (!res.ok) { setMessage({ ok: false, text: json.error || 'Send failed' }); return; }
    setMessage({ ok: true, text: `${json.period} report sent to ${json.sentTo.length} recipient${json.sentTo.length === 1 ? '' : 's'}.` });
  };

  return (
    <Card className="lg:col-span-2">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2"><Mail className="w-4 h-4" /> Monthly email report</CardTitle>
        <CardDescription>
          On the 1st of every month, last month&apos;s report (with the full CSV attached) is emailed to these addresses.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {settings === null && !message && <p className="text-sm text-muted-foreground">Loading…</p>}
        {settings && (
          <>
            {emails.length === 0 ? (
              <p className="text-sm text-muted-foreground">No recipients: the monthly email is off.</p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {emails.map((e) => (
                  <li key={e} className="flex items-center gap-1 rounded-full border bg-muted/50 pl-3 pr-1 py-1 text-sm">
                    {e}
                    <button
                      type="button"
                      onClick={() => setEmails((prev) => prev.filter((x) => x !== e))}
                      className="p-0.5 rounded-full text-muted-foreground hover:text-destructive"
                      aria-label={`Remove ${e}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap gap-2">
              <input
                type="email"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
                placeholder="name@example.com"
                className="h-9 flex-1 min-w-[220px] rounded-md border border-input bg-background px-3 text-sm"
              />
              <Button type="button" variant="outline" size="sm" onClick={add} disabled={!draft.trim()} className="gap-1">
                <Plus className="w-4 h-4" /> Add
              </Button>
              <Button type="button" size="sm" onClick={save} disabled={!dirty || busy !== null}>
                {busy === 'save' ? 'Saving…' : 'Save recipients'}
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1 border-t">
              {confirmSend ? (
                <>
                  <span className="text-sm">Send the {settings.nextPeriod} report to {settings.emails.length} recipient{settings.emails.length === 1 ? '' : 's'} now?</span>
                  <Button type="button" size="sm" onClick={send} className="gap-1"><Send className="w-4 h-4" /> Yes, send</Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setConfirmSend(false)}>Cancel</Button>
                </>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setConfirmSend(true)}
                  disabled={busy !== null || dirty || settings.emails.length === 0}
                  className="gap-1 mt-2"
                  title={dirty ? 'Save recipients first' : undefined}
                >
                  <Send className="w-4 h-4" /> {busy === 'send' ? 'Sending…' : `Send ${settings.nextPeriod} report now`}
                </Button>
              )}
              {settings.lastMonth && (
                <span className="text-xs text-muted-foreground mt-2">Last automatic send: {settings.lastMonth}</span>
              )}
            </div>
          </>
        )}
        {message && <p className={`text-sm ${message.ok ? 'text-green-700' : 'text-destructive'}`}>{message.text}</p>}
      </CardContent>
    </Card>
  );
}
