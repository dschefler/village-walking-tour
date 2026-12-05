'use client';

import { createContext, useContext, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { LOCALE_COOKIE, makeT, type Locale, type TFunction } from './index';
import { setSpeechLanguage } from '@/lib/speech';
import { track } from '@/lib/analytics';

interface LocaleContextValue {
  locale: Locale;
  t: TFunction;
  /** Whether this tour offers a language switch at all */
  multilingual: boolean;
  setLocale: (locale: Locale) => void;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

const ENGLISH: LocaleContextValue = { locale: 'en', t: makeT('en'), multilingual: false, setLocale: () => {} };

export function LocaleProvider({
  locale,
  multilingual,
  children,
}: {
  locale: Locale;
  multilingual: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();

  useEffect(() => {
    document.documentElement.lang = locale;
    setSpeechLanguage(locale);
  }, [locale]);

  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      t: makeT(locale),
      multilingual,
      setLocale: (next) => {
        track('language_switch', { from: locale, to: next });
        document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
        // Server components read the cookie, so re-render the page in the new language
        router.refresh();
      },
    }),
    [locale, multilingual, router]
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

/** Language and translate function; English everywhere outside a tenant tour */
export function useLocale(): LocaleContextValue {
  return useContext(LocaleContext) ?? ENGLISH;
}
