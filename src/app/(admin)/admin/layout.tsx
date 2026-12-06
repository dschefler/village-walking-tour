import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Map, Image, LogOut, Home, Settings, Megaphone, BarChart2, LineChart } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { tenantIconMetadata } from '@/lib/tenant-icons';
import { Button } from '@/components/ui/button';

async function signOut() {
  'use server';
  const supabase = createClient();
  await supabase.auth.signOut();
  redirect('/login');
}

// Same bug as the dashboard layout: no title metadata here meant every
// page under /admin — including /admin/tours/[id]/edit, which ordinary
// customers now reach too — fell through to the root layout's hardcoded
// "Southampton Village Walking Tour" default.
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
  return { title: { absolute: orgName ? `${orgName} — Admin` : 'Tour Admin' }, ...(icons ? { icons } : {}) };
}

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  return (
    <div className="min-h-screen flex">
      {/* Sidebar */}
      <aside className="w-64 bg-card border-r flex flex-col">
        <div className="p-4 border-b">
          <h1 className="font-bold text-lg">Tour Admin</h1>
          <p className="text-xs text-muted-foreground truncate">{user.email}</p>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          <Link
            href="/admin"
            className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-muted transition-colors"
          >
            <Home className="w-5 h-5" />
            Dashboard
          </Link>
          <Link
            href="/admin/tours"
            className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-muted transition-colors"
          >
            <Map className="w-5 h-5" />
            Tours
          </Link>
          <Link
            href="/admin/media"
            className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-muted transition-colors"
          >
            <Image className="w-5 h-5" />
            Media Library
          </Link>
          <Link
            href="/admin/marketing"
            className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-muted transition-colors"
          >
            <Megaphone className="w-5 h-5" />
            Marketing
          </Link>
          <Link
            href="/admin/analytics"
            className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-muted transition-colors"
          >
            <LineChart className="w-5 h-5" />
            Analytics
          </Link>
          <Link
            href="/admin/usage"
            className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-muted transition-colors"
          >
            <BarChart2 className="w-5 h-5" />
            Usage
          </Link>
        </nav>

        <div className="p-4 border-t space-y-1">
          <Link
            href="/"
            className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-muted transition-colors text-muted-foreground"
          >
            <Home className="w-5 h-5" />
            View Public Site
          </Link>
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
