"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { NAV } from "./nav";

const active = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

export function Sidebar() {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  return (
    <aside className={`hidden shrink-0 flex-col border-r border-line bg-surface transition-[width] md:flex ${collapsed ? "w-[68px]" : "w-60"}`}>
      <div className="flex h-14 items-center justify-between px-4">
        {!collapsed && <span className="text-section">Mindspace</span>}
        <button onClick={() => setCollapsed(!collapsed)} className="rounded-ctl p-2 text-muted hover:bg-bg" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}>
          {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>
      </div>
      <nav aria-label="Primary" className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-4">
        {NAV.filter((n) => !n.hidden).map(({ href, label, icon: Icon }) => {
          const on = active(path, href);
          return (
            <Link key={href} href={href} title={label} aria-current={on ? "page" : undefined}
              className={`flex items-center gap-3 rounded-ctl border-l-2 px-3 py-2 text-body ${on ? "border-accent bg-bg font-medium text-ink" : "border-transparent text-muted hover:bg-bg hover:text-ink"}`}>
              <Icon size={18} className={on ? "text-accent" : ""} />
              {!collapsed && label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
