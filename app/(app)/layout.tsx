import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { getAuth, getDisplayName } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";
import { Sidebar } from "@/components/sidebar";
import { BottomNav } from "@/components/bottom-nav";
import { ThemeToggle } from "@/components/theme";
import { ConfirmButton } from "@/components/confirm-button";
import { ReminderWatcher } from "@/components/reminders";
import { OfflineSync } from "@/components/offline-sync";
import Link from "next/link";
import { Plus } from "lucide-react";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user } = await getAuth();
  if (!user) redirect("/login");
  const name = await getDisplayName();
  return (
    <div className="flex min-h-dvh w-full max-w-[100vw] overflow-x-hidden">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between bg-bg px-4 pt-[env(safe-area-inset-top)] md:px-8">
          <span className="text-section md:hidden">Mindspace</span>
          <span className="hidden font-hand text-xl text-accent md:block">{name ? `Hi, ${name}` : ""}</span>
          <div className="flex items-center gap-2">
            <Link href="/share" className="btn-primary hidden md:inline-flex"><Plus size={16} aria-hidden />Save something</Link>
            <ThemeToggle />
            <form action={signOut}>
              {user.is_anonymous
                ? <ConfirmButton message="Signing out ends your guest session and these saves cannot be recovered. Create an account first to keep them. Sign out anyway?"><LogOut size={16} />Sign out</ConfirmButton>
                : <button className="btn-quiet" type="submit"><LogOut size={16} />Sign out</button>}
            </form>
          </div>
        </header>
        {user.is_anonymous && (
          <div role="status" className="bg-tint px-4 py-2 text-center text-meta">
            You&apos;re using a guest account: up to 25 saves, no uploads, removed after 14 days.{" "}
            <Link href="/upgrade" className="font-medium text-accent underline">Create an account to keep everything</Link>
          </div>
        )}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 md:px-8 md:pb-10">{children}</main>
      </div>
      <ReminderWatcher />
      <OfflineSync />
      <BottomNav />
    </div>
  );
}
