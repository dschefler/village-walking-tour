import { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { tenantForHost } from '@/lib/tenant-domains';

export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  const host = headers().get('host') || '';
  const isWTB = host.includes('walkingtourbuilder.com');
  const tenant = tenantForHost(host);
  const tenantHost = host.split(':')[0].replace(/^www\./, '');

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/dashboard/', '/admin/'],
    },
    sitemap: tenant
      ? `https://${tenantHost}/sitemap.xml`
      : isWTB
        ? 'https://walkingtourbuilder.com/sitemap.xml'
        : 'https://southamptonwalkingtour.com/sitemap.xml',
  };
}
