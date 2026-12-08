'use client';

import { useEffect, useId, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { TermsText } from './TermsText';
import { termsFor, termsStorageKey } from '@/lib/terms';
import { visitorId } from '@/lib/analytics';
import { useLocale } from '@/lib/i18n/client';
import { LanguageToggle } from '@/components/layout/LanguageToggle';

/**
 * Click-through acceptance screen. Covers the whole app until the visitor
 * checks the box and taps Continue, and shows again whenever the Terms version
 * changes. The layout's inline script (termsInitScript) marks <html> before
 * first paint when this browser already accepted, so returning visitors never
 * see it flash. Each acceptance is logged by /api/terms/accept.
 */
export function TermsGate({ orgSlug }: { orgSlug: string }) {
  const terms = termsFor(orgSlug);
  const pathname = usePathname();
  const [accepted, setAccepted] = useState(false);
  const [checked, setChecked] = useState(false);
  const [showFull, setShowFull] = useState(false);
  const { locale } = useLocale();
  const headingId = useId();
  const checkboxId = useId();

  useEffect(() => {
    if (!terms) return;
    try {
      if (localStorage.getItem(termsStorageKey(orgSlug)) === terms.version) setAccepted(true);
    } catch { /* storage blocked: ask each visit */ }
  }, [orgSlug, terms]);

  // The full Terms page itself stays readable without accepting first
  if (!terms || accepted || pathname?.endsWith('/terms')) return null;

  const es = locale === 'es' && terms.gateTranslations?.es;
  const gate = es || terms.gate;

  const accept = () => {
    if (!checked) return;
    const body = JSON.stringify({
      org: orgSlug,
      visitor_id: visitorId(),
      version: terms.version,
      locale: document.documentElement.lang || 'en',
    });
    fetch('/api/terms/accept', { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true }).catch(() => {});
    try { localStorage.setItem(termsStorageKey(orgSlug), terms.version); } catch { /* ignore */ }
    document.documentElement.setAttribute('data-terms-ok', '');
    setAccepted(true);
  };

  return (
    <div
      className="terms-gate fixed inset-0 z-[1000] flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={headingId}
    >
      <style>{`
        html[data-terms-ok] .terms-gate { display: none; }
        html:not([data-terms-ok]) body { overflow: hidden; }
      `}</style>
      <div className="w-full sm:max-w-lg max-h-[100dvh] sm:max-h-[90dvh] flex flex-col bg-background text-foreground sm:rounded-xl shadow-2xl">
        <div className="overflow-y-auto overscroll-contain px-5 pt-6 pb-4">
          <div className="flex items-start justify-between gap-3 mb-3">
            <h2 id={headingId} className="text-xl font-bold">{gate.heading}</h2>
            {terms.gateTranslations?.es && <div className="shrink-0 pt-0.5"><LanguageToggle /></div>}
          </div>
          {gate.paragraphs.map((p) => (
            <p key={p} className="text-sm leading-relaxed mb-3">{p}</p>
          ))}

          <button
            type="button"
            onClick={() => setShowFull((v) => !v)}
            className="text-sm font-semibold text-primary underline underline-offset-2 mb-3"
            aria-expanded={showFull}
          >
            {es
              ? (showFull ? 'Ocultar los Términos completos' : 'Leer los Términos completos (en inglés)')
              : (showFull ? 'Hide the full Terms' : `Read the full ${terms.title}`)}
          </button>
          {showFull && (
            <div className="rounded-lg border p-4 mb-3">
              <TermsText terms={terms} />
            </div>
          )}
        </div>

        <div className="border-t px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <label htmlFor={checkboxId} className="flex items-start gap-3 text-sm leading-snug cursor-pointer">
            <input
              id={checkboxId}
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-[hsl(var(--primary))]"
            />
            <span>{gate.checkbox}</span>
          </label>
          <Button className="w-full mt-4" size="lg" disabled={!checked} onClick={accept}>
            {gate.button}
          </Button>
        </div>
      </div>
    </div>
  );
}

