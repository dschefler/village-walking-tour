import { ES } from './es';

// Visitor-facing language support for tenant tours. UI text is translated by
// looking up the English string itself in the Spanish table (es.ts), so any
// string without a translation simply stays in English. Tour content (sites,
// tours, curated tours, the About text) carries its own Spanish copy in a
// `translations` JSONB column: { es: { description: '...' } }.

export type Locale = 'en' | 'es';

export const LOCALE_COOKIE = 'tour_lang';

export const LOCALE_NAMES: Record<Locale, string> = { en: 'English', es: 'Español' };

const TABLES: Record<Locale, Record<string, string>> = { en: {}, es: ES };

export type TFunction = (text: string, vars?: Record<string, string | number>) => string;

export function makeT(locale: Locale): TFunction {
  const table = TABLES[locale];
  return (text, vars) => {
    let out = table[text] ?? text;
    if (vars) for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(String(v));
    return out;
  };
}

export type Translations = Partial<Record<Locale, Record<string, string | undefined>>> | null | undefined;

/** A content field in the visitor's language, falling back to the original English */
export function localized<T extends { translations?: Translations }>(
  row: T | null | undefined,
  field: keyof T & string,
  locale: Locale
): string | null {
  if (!row) return null;
  if (locale !== 'en') {
    const value = row.translations?.[locale]?.[field];
    if (typeof value === 'string' && value.trim()) return value;
  }
  const original = row[field];
  return typeof original === 'string' ? original : null;
}

/** Org setting: does this tour offer a Spanish version? */
export function offersSpanish(org: { languages?: string[] | null } | null | undefined): boolean {
  return !!org?.languages?.includes('es');
}

/** Copy of a row with the given content fields swapped for the visitor's language */
export function localizeRow<T extends { translations?: Translations }>(row: T, fields: (keyof T & string)[], locale: Locale): T {
  if (locale === 'en' || !row.translations?.[locale]) return row;
  const out = { ...row };
  for (const f of fields) {
    const v = localized(row, f, locale);
    if (v !== null) (out as Record<string, unknown>)[f] = v;
  }
  return out;
}

/** Content fields of a site that have translations (audio_url = the Spanish narration) */
export const SITE_TEXT_FIELDS = ['name', 'description', 'start_point', 'audio_url'] as const;
