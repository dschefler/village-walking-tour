'use client';

import { useLocale } from '@/lib/i18n/client';
import type { Locale } from '@/lib/i18n';

const OPTIONS: { value: Locale; label: string; name: string }[] = [
  { value: 'en', label: 'EN', name: 'English' },
  { value: 'es', label: 'ES', name: 'Español' },
];

/** EN | ES switch in the menu bar; only shown on tours that offer Spanish */
export function LanguageToggle({ transparent = false }: { transparent?: boolean }) {
  const { locale, setLocale, multilingual } = useLocale();
  if (!multilingual) return null;

  return (
    <div
      role="group"
      aria-label="Language / Idioma"
      className={`flex items-center rounded-full border p-0.5 text-xs font-semibold ${
        transparent ? 'border-white/60 bg-black/20' : 'border-border bg-background'
      }`}
    >
      {OPTIONS.map(({ value, label, name }) => {
        const active = locale === value;
        return (
          <button
            key={value}
            type="button"
            lang={value}
            onClick={() => !active && setLocale(value)}
            aria-pressed={active}
            aria-label={name}
            title={name}
            className={`min-w-[2.25rem] rounded-full px-2 py-1 transition-colors ${
              active
                ? 'bg-secondary text-secondary-foreground'
                : transparent
                  ? 'text-white hover:bg-white/20'
                  : 'text-foreground hover:bg-muted'
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
