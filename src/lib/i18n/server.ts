import { cache } from 'react';
import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { LOCALE_COOKIE, makeT, offersSpanish, type Locale } from './index';

const getOrgLanguages = cache(async (orgSlug: string) => {
  const supabase = createClient();
  const { data } = await supabase.from('organizations').select('languages').eq('slug', orgSlug).single();
  return data as { languages: string[] | null } | null;
});

/** The visitor's chosen language for this tour; English unless the tour offers Spanish */
export async function getLocale(orgSlug: string): Promise<Locale> {
  if (cookies().get(LOCALE_COOKIE)?.value !== 'es') return 'en';
  return offersSpanish(await getOrgLanguages(orgSlug)) ? 'es' : 'en';
}

export async function getT(orgSlug: string) {
  const locale = await getLocale(orgSlug);
  return { locale, t: makeT(locale) };
}
