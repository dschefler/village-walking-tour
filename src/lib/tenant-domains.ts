/** Tenants with their own domain (www. is stripped before lookup) */
export const TENANT_DOMAINS: Record<string, string> = {
  'explorestatestreet.com': 'state-street',
};

export function tenantForHost(host: string | null | undefined): string | undefined {
  return TENANT_DOMAINS[(host || '').split(':')[0].replace(/^www\./, '')];
}

export function domainForTenant(orgSlug: string): string | undefined {
  return Object.keys(TENANT_DOMAINS).find((d) => TENANT_DOMAINS[d] === orgSlug);
}
