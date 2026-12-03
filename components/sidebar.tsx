"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV } from "./nav";

const active = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

export function Sidebar() {
  const path = usePathname();
  return (
    <aside className="hidden w-56 shrink-0 flex-col border-r border-line bg-bg md:flex">
      <div className="px-7 pb-5 pt-8"><span className="font-display text-2xl italic">mindspace</span></div>
      <nav aria-label="Primary" className="space-y-1 px-3">
        {NAV.filter((n) => !n.hidden).map(({ href, label, icon: Icon }) => {
          const on = active(path, href);
          return (
            <Link key={href} href={href} aria-current={on ? "page" : undefined}
              className={`flex items-center gap-3 rounded-2xl px-4 py-2.5 text-body ${on ? "bg-tint font-medium text-ink" : "text-muted hover:bg-surface hover:text-ink"}`}>
              <Icon size={18} className={on ? "text-accent" : ""} aria-hidden />{label}
            </Link>
          );
        })}
      </nav>
      <svg viewBox="0 0 240 150" className="mx-4 mt-auto" aria-hidden="true">
        <circle cx="70" cy="48" r="20" fill="#F6D5C3" />
        <path d="M0 150V100c30-26 60-18 90-4s60 20 90-6 40-20 60-10v70z" fill="#CFC6EA" />
        <path d="M0 150v-30c40-24 80-6 120 4s80 4 120-14v40z" fill="#9B8BCB" />
        <path d="M160 40q6-6 12 0M176 52q5-5 10 0" stroke="#7C6BB5" fill="none" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <p className="px-7 pb-8 pt-3 font-display text-meta italic text-muted">Collect today, cherish tomorrow.</p>
    </aside>
  );
}
