export type NarrationLanguage = 'en' | 'es';

function keyEnvName(orgSlug: string): string {
  return `ELEVENLABS_API_KEY_${orgSlug.toUpperCase().replace(/[^A-Z0-9]/g, '_')}`;
}

/**
 * Tenants that narrate on their own ElevenLabs account. Their key lives in a
 * Vercel env var named after the slug (state-street → ELEVENLABS_API_KEY_STATE_STREET);
 * everyone else uses the platform key.
 */
export function elevenLabsKeyFor(orgSlug: string | null | undefined): string | undefined {
  return (orgSlug && process.env[keyEnvName(orgSlug)]) || process.env.ELEVENLABS_API_KEY;
}

/** True when the tenant pays ElevenLabs directly, so the platform's monthly narration cap doesn't apply */
export function usesOwnElevenLabsAccount(orgSlug: string | null | undefined): boolean {
  return !!(orgSlug && process.env[keyEnvName(orgSlug)]);
}

/**
 * Voices that only exist on a tenant's own ElevenLabs account (e.g. a
 * professional voice clone), per narration language. Every narration in that
 * language uses it, and the voice picker is hidden. A language without its own
 * voice falls back to the English one (the multilingual model speaks both).
 */
const ORG_LOCKED_VOICES: Record<string, Partial<Record<NarrationLanguage, string>>> = {
  southampton: { en: '2RSrGXhRlTEUFC0nwaNn' }, // Chuck Newsworthy
  // State Street (PASEO) — voices from the client's ElevenLabs account
  'state-street': {
    // en: '<English voice id>',
    // es: '<Spanish voice id>',
  },
};

export function lockedVoiceFor(orgSlug: string | null | undefined, language: NarrationLanguage = 'en'): string | undefined {
  const voices = orgSlug ? ORG_LOCKED_VOICES[orgSlug] : undefined;
  return voices?.[language] ?? voices?.en;
}
