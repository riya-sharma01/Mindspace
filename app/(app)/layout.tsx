import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";
import { Sidebar } from "@/components/sidebar";
import { BottomNav } from "@/components/bottom-nav";
import { ThemeToggle } from "@/components/theme";
import { ReminderWatcher } from "@/components/reminders";
import Link from "next/link";
import { Plus } from "lucide-react";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return (
    <div className="flex min-h-dvh">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-line bg-surface px-4 pt-[env(safe-area-inset-top)] md:px-8">
          <span className="text-section md:hidden">Mindspace</span>
          <span className="hidden text-meta text-muted md:block">{user.email}</span>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <form action={signOut}><button className="btn-quiet" type="submit"><LogOut size={16} />Sign out</button></form>
          </div>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 pb-28 md:px-8 md:pb-10">{children}</main>
      </div>
      <ReminderWatcher />
      <Link href="/share" aria-label="Save something" className="fixed bottom-20 right-4 z-40 grid h-14 w-14 place-items-center rounded-full bg-accent text-on-accent shadow-raised md:hidden"><Plus size={26} /></Link>
      <BottomNav />
    </div>
  );
}
