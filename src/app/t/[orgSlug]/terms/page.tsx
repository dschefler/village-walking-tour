import { redirect } from 'next/navigation';
import { NavigationHeader } from '@/components/layout/NavigationHeader';
import { Footer } from '@/components/layout/Footer';
import { TermsText } from '@/components/terms/TermsText';
import { termsFor } from '@/lib/terms';

export function generateMetadata({ params }: { params: { orgSlug: string } }) {
  const terms = termsFor(params.orgSlug);
  return terms ? { title: { absolute: terms.title } } : {};
}

export default function TenantTermsPage({ params }: { params: { orgSlug: string } }) {
  const terms = termsFor(params.orgSlug);
  // Tours without their own Terms use the platform's
  if (!terms) redirect('/terms');

  return (
    <div className="min-h-screen flex flex-col">
      <NavigationHeader orgSlug={params.orgSlug} />
      <main className="flex-1 container mx-auto px-4 py-8 max-w-3xl">
        <h1 className="text-2xl md:text-3xl font-bold mb-6">Terms of Use</h1>
        <TermsText terms={terms} />
      </main>
      <Footer />
    </div>
  );
}
