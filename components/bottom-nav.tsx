"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, LayoutGrid, Plus, Shuffle, Settings } from "lucide-react";

const ITEMS = [{ href: "/", label: "Home", icon: Home }, { href: "/boards", label: "Boards", icon: LayoutGrid }, null,
  { href: "/rediscover", label: "Rediscover", icon: Shuffle }, { href: "/settings", label: "Settings", icon: Settings }];

export function BottomNav() {
  const path = usePathname();
  return (
    <nav aria-label="Primary" className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 flex items-center justify-around rounded-full border border-line bg-surface px-2 py-2 shadow-raised md:hidden">
      {ITEMS.map((it) => {
        if (!it) return (
          <Link key="add" href="/share" aria-label="Save something" className="grid h-14 w-14 place-items-center rounded-full bg-gradient-accent text-on-accent shadow-raised"><Plus size={26} /></Link>
        );
        const on = it.href === "/" ? path === "/" : path.startsWith(it.href);
        const Icon = it.icon;
        return (
          <Link key={it.href} href={it.href} aria-label={it.label} aria-current={on ? "page" : undefined} className={`grid h-12 w-12 place-items-center rounded-full ${on ? "text-accent" : "text-ink"}`}><Icon size={22} /></Link>
        );
      })}
    </nav>
  );
}
