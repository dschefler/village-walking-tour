// Tours with their own icons. Others fall back to the defaults in /icons.
// favicons: browser tab. appIcons: home screen / installed app (full-bleed squares).
export interface TenantIcons {
  favicons: { url: string; sizes: string; type: string }[];
  apple: string;
  manifest: { src: string; sizes: string; type: string; purpose?: string }[];
}

const TENANT_ICONS: Record<string, TenantIcons> = {
  'state-street': {
    favicons: [
      { url: '/icons/state-street/favicon-16.png', sizes: '16x16', type: 'image/png' },
      { url: '/icons/state-street/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icons/state-street/favicon-210.png', sizes: '210x210', type: 'image/png' },
    ],
    apple: '/icons/state-street/app-icon-180.png',
    manifest: [
      { src: '/icons/state-street/app-icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/state-street/app-icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/state-street/app-icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  },
};

export function tenantIcons(slug: string | null | undefined): TenantIcons | undefined {
  return slug ? TENANT_ICONS[slug] : undefined;
}

/** Next.js `icons` metadata for a tour, or undefined to keep the inherited ones */
export function tenantIconMetadata(slug: string | null | undefined) {
  const t = tenantIcons(slug);
  return t ? { icon: t.favicons, apple: t.apple } : undefined;
}
