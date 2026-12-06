import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Map, Image, LogOut, Home, Settings, Wand2, Bookmark, LineChart } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { tenantIconMetadata } from '@/lib/tenant-icons';
import { Button } from '@/components/ui/button';

async function signOut() {
  'use server';
  const supabase = createClient();
  await supabase.auth.signOut();
  redirect('/login');
}

// This route had no title metadata at all, so every customer's dashboard
// fell through to the root layout's hardcoded default — literally
// "Southampton Village Walking Tour" in the browser tab, regardless of
// which org's dashboard they were actually looking at. `absolute`
// bypasses the root layout's title template rather than being wrapped by
// it (same fix as the /t/[orgSlug] tenant pages).
export async function generateMetadata() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return {};

  const { data: membership } = await supabase
    .from('organization_members')
    .select('organization:organizations(name, slug)')
    .eq('user_id', user.id)
    .limit(1)
    .single();

  const orgName = (membership?.organization as unknown as { name: string } | null)?.name;
  const orgSlug = (membership?.organization as unknown as { slug: string } | null)?.slug;
  const icons = tenantIconMetadata(orgSlug);
  if (!orgName) return {};

  return { title: { absolute: `${orgName} — Dashboard` }, ...(icons ? { icons } : {}) };
}

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // Get user's org
  const { data: membership } = await supabase
    .from('organization_members')
    .select('organization_id, role, organization:organizations(name, slug)')
    .eq('user_id', user.id)
    .limit(1)
    .single();

  const orgData = membership?.organization as unknown as { name: string; slug: string } | null;
  const orgName = orgData?.name || 'Your Organization';
  const orgSlug = orgData?.slug;

  return (
    <div className="min-h-screen flex" style={{
      '--primary': '177 82% 24%',
      '--primary-foreground': '0 0% 100%',
      '--accent': '20 66% 56%',
      '--accent-foreground': '0 0% 100%',
      '--ring': '177 82% 24%',
    } as React.CSSProperties}>
      {/* Sidebar */}
      <aside className="w-64 bg-card border-r flex flex-col">
        <div className="p-4 border-b">
          <h1 className="font-bold text-lg">Tour Dashboard</h1>
          <p className="text-xs text-muted-foreground truncate">{orgName}</p>
          <p className="text-xs text-muted-foreground truncate">{user.email}</p>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          <Link
            href="/dashboard"
            className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-muted transition-colors"
          >
            <Home className="w-5 h-5" />
            Dashboard
          </Link>
          <Link
            href="/dashboard/tours"
            className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-muted transition-colors"
          >
            <Map className="w-5 h-5" />
            Tours
          </Link>
          <Link
            href="/dashboard/media"
            className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-muted transition-colors"
          >
            <Image className="w-5 h-5" />
            Media Library
          </Link>
          <Link
            href="/dashboard/curated-tours"
            className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-muted transition-colors"
          >
            <Bookmark className="w-5 h-5" />
            Curated Tours
          </Link>
          <Link
            href="/dashboard/analytics"
            className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-muted transition-colors"
          >
            <LineChart className="w-5 h-5" />
            Analytics
          </Link>
          <Link
            href="/dashboard/settings"
            className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-muted transition-colors"
          >
            <Settings className="w-5 h-5" />
            Settings
          </Link>
          <Link
            href="/dashboard/onboarding"
            className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-muted transition-colors text-primary"
          >
            <Wand2 className="w-5 h-5" />
            Setup Wizard
          </Link>
        </nav>

        <div className="p-4 border-t space-y-1">
          {orgSlug && (
            <Link
              href={`/t/${orgSlug}`}
              className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-muted transition-colors text-muted-foreground"
            >
              <Home className="w-5 h-5" />
              View Public Site
            </Link>
          )}
          <form action={signOut}>
            <button
              type="submit"
              className="w-full flex items-center gap-3 px-3 py-2 rounded-md hover:bg-muted transition-colors text-muted-foreground"
            >
              <LogOut className="w-5 h-5" />
              Sign Out
            </button>
          </form>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto bg-muted/30">
        {children}
      </main>
    </div>
  );
}
