import { tenantPageMetadata } from '@/lib/seo';

// The page itself is a client component, so its search title and description live here
export async function generateMetadata({ params }: { params: { orgSlug: string } }) {
  return (await tenantPageMetadata(params.orgSlug, 'historic-sites')) ?? {};
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
