"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { NAV, type NavItem } from "./nav";

const active = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

export function Sidebar() {
  const path = usePathname();
  const items = NAV.filter((n) => !n.hidden);
  const main = items.filter((n) => !n.more && n.slug !== "settings");
  const more = items.filter((n) => n.more);
  const settings = items.find((n) => n.slug === "settings");
  const moreActive = more.some((n) => active(path, n.href));
  const row = ({ href, label, icon: Icon }: NavItem) => {
    const on = active(path, href);
    return (
      <Link key={href} href={href} aria-current={on ? "page" : undefined}
        className={`flex items-center gap-3 rounded-2xl px-4 py-2.5 text-body ${on ? "bg-tint font-medium text-ink" : "text-muted hover:bg-surface hover:text-ink"}`}>
        <Icon size={18} className={on ? "text-accent" : ""} aria-hidden />{label}
      </Link>
    );
  };
  return (
    <aside className="hidden w-56 shrink-0 flex-col border-r border-line bg-bg md:flex">
      <div className="px-7 pb-5 pt-8"><span className="font-display text-2xl italic">mindspace</span></div>
      <nav aria-label="Primary" className="space-y-1 px-3">
        {main.map(row)}
        <details className="group" open={moreActive || undefined}>
          <summary className="flex cursor-pointer list-none items-center justify-between rounded-2xl px-4 py-2.5 text-body text-muted hover:bg-surface hover:text-ink [&::-webkit-details-marker]:hidden">
            More<ChevronDown size={16} className="transition group-open:rotate-180" aria-hidden />
          </summary>
          <div className="mt-1 space-y-1 border-l border-line pl-2">{more.map(row)}</div>
        </details>
        {settings && row(settings)}
      </nav>
      <svg viewBox="0 0 240 150" className="mx-4 mt-auto" aria-hidden="true">
        <circle cx="70" cy="48" r="20" fill="#E9C9A6" />
        <path d="M0 150V100c30-26 60-18 90-4s60 20 90-6 40-20 60-10v70z" fill="#DCCDAB" />
        <path d="M0 150v-30c40-24 80-6 120 4s80 4 120-14v40z" fill="#B7A57C" />
        <path d="M160 40q6-6 12 0M176 52q5-5 10 0" stroke="#8A7752" fill="none" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <p className="px-7 pb-8 pt-3 font-display text-meta italic text-muted">Collect today, cherish tomorrow.</p>
    </aside>
  );
}
