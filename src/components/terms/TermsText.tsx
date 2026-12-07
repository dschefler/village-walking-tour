import type { TourTerms } from '@/lib/terms';

/** The full Terms: summary, notice and every section */
export function TermsText({ terms }: { terms: TourTerms }) {
  return (
    <div className="space-y-6 text-sm leading-relaxed">
      <section className="rounded-lg border border-primary/30 bg-primary/5 p-4">
        <h2 className="font-semibold text-base mb-1">{terms.summary.heading}</h2>
        <p className="text-xs text-muted-foreground mb-3">{terms.summary.note}</p>
        <ul className="list-disc pl-5 space-y-1.5">
          {terms.summary.items.map(([lead, rest]) => (
            <li key={lead}><strong>{lead}</strong> {rest}</li>
          ))}
        </ul>
      </section>

      <div>
        <h2 className="text-lg font-bold">{terms.title}</h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          Version {terms.version}{terms.effective ? ` · Effective ${terms.effective}` : ''}
        </p>
      </div>

      <p className="font-semibold">{terms.notice}</p>

      {terms.sections.map((s) => (
        <section key={s.heading} className="space-y-2">
          <h3 className="font-semibold text-base">{s.heading}</h3>
          {s.blocks.map((b, i) =>
            Array.isArray(b) ? (
              <ul key={i} className="list-disc pl-5 space-y-1">
                {b.map((item) => <li key={item}>{item}</li>)}
              </ul>
            ) : (
              <p key={i}>{b}</p>
            )
          )}
        </section>
      ))}
    </div>
  );
}
