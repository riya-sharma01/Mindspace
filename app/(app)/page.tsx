import Link from "next/link";
import { Search, Bell } from "lucide-react";
import { getAuth } from "@/lib/supabase/server";
import { finishReminder, snoozeReminder } from "@/lib/actions";
import { QuickSave } from "@/components/quick-save";
import { PinGrid } from "@/components/pin-grid";
import { cardInfo } from "@/lib/thumbs";
import { Flash } from "@/components/flash";
import { ItemLink } from "@/components/item-link";
import { Greeting } from "@/components/greeting";
import { getForgotten } from "@/lib/forgotten";
import { SUMMARY_COLS, type Summary } from "@/lib/types";

type Rem = { id: string; title: string; remind_at: string; source_url: string | null };

function Reminders({ items, limit, now }: { items: Rem[]; limit: number; now: number }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby="rem" className="shrink-0">
      <h2 id="rem" className="mb-1.5 flex items-center gap-1.5 text-label"><Bell size={14} aria-hidden />Reminders</h2>
      <ul className="divide-y divide-line rounded-2xl bg-surface shadow-raised">
        {items.slice(0, limit).map((x) => {
          const due = new Date(x.remind_at).getTime() <= now;
          return (
            <li key={x.id} className="flex items-center justify-between gap-2 px-3 py-2">
              <ItemLink id={x.id} url={x.source_url} className="min-w-0">
                <span className="block truncate text-meta font-medium">{x.title}</span>
                <span className={`text-[11px] ${due ? "font-medium text-warning" : "text-muted"}`}>{due ? "Due now" : new Date(x.remind_at).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}</span>
              </ItemLink>
              <div className="flex shrink-0 gap-1">
                <form action={snoozeReminder}><input type="hidden" name="id" value={x.id} /><button className="rounded-full px-2.5 py-2 text-[11px] text-muted hover:bg-bg" type="submit">Snooze</button></form>
                <form action={finishReminder}><input type="hidden" name="id" value={x.id} /><button className="rounded-full px-2.5 py-2 text-[11px] text-accent hover:bg-bg" type="submit">Done</button></form>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default async function Home({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const sp = await searchParams;
  const { supabase, user } = await getAuth();
  const [{ data: r }, { data: s }, forgottenRes, { data: tg }] = await Promise.all([
    supabase.from("resources").select("id,title,remind_at,source_url").not("remind_at", "is", null).neq("status", "deleted").order("remind_at").limit(8),
    supabase.from("resources").select(SUMMARY_COLS).neq("status", "deleted").order("created_at", { ascending: false }).limit(8),
    getForgotten(supabase, 1),
    supabase.from("tags").select("name").order("name").limit(6),
  ]);
  const reminders = (r ?? []) as Rem[];
  const recent = (s ?? []) as Summary[];
  const tagNames = ((tg ?? []) as { name: string }[]).map((t) => t.name);
  const name = user?.email?.split("@")[0] ?? "there";
  const now = Date.now();
  const dueNow = reminders.filter((x) => new Date(x.remind_at).getTime() <= now).length;
  const info = await cardInfo(supabase, recent);
  return (
    // One screen: everything on Home fits the window, so there is nothing to scroll.
    <div className="mx-auto h-[calc(100dvh-3.5rem-1.5rem-6rem)] max-w-6xl overflow-hidden md:grid md:h-[calc(100dvh-3.5rem-3rem)] md:grid-cols-[1fr_21rem] md:gap-6">
      <section className="flex h-full min-h-0 flex-col gap-3 overflow-hidden">
        <Flash ok={sp.ok} />
        <header className="relative shrink-0 overflow-hidden rounded-3xl p-4" style={{ backgroundImage: "linear-gradient(120deg, color-mix(in srgb, var(--accent) 16%, var(--surface)), color-mix(in srgb, #F6D5C3 55%, var(--surface)))" }}>
          <svg className="pointer-events-none absolute bottom-0 right-0 h-full" viewBox="0 0 200 100" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
            <circle cx="150" cy="36" r="17" fill="#F6D5C3" /><path d="M40 100c30-34 60-26 90-8s50 8 70-14v22z" fill="#CFC6EA" /><path d="M90 100c26-24 56-20 84-4l26-6v10z" fill="#9B8BCB" opacity=".85" />
          </svg>
          <div className="relative">
          <Greeting name={name} />
          <p className="mt-0.5 font-display text-base italic text-accent">
            {dueNow > 0 ? `${dueNow} thing${dueNow === 1 ? " is" : "s are"} waiting for you.` : "Everything is in its place."}
            {forgottenRes.total > 0 && <> <Link href="/review" className="underline">{forgottenRes.total} to revisit</Link></>}
          </p>
          </div>
        </header>
        <form action="/library" role="search" className="relative shrink-0">
          <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <input name="q" className="field rounded-full py-2.5 pl-10 shadow-raised" placeholder="Find something you saved" aria-label="Search everything you saved" />
        </form>
        {tagNames.length > 0 && (
          <nav aria-label="Boards" className="flex shrink-0 gap-x-5 overflow-hidden whitespace-nowrap font-display text-base">
            <Link href="/library" className="border-b-2 border-accent py-1 text-ink">All</Link>
            {tagNames.map((n) => <Link key={n} href={`/library?tag=${encodeURIComponent(n)}`} className="border-b-2 border-transparent py-1 capitalize text-muted hover:text-ink">{n}</Link>)}
          </nav>
        )}
        <div className="md:hidden"><Reminders items={reminders} limit={2} now={now} /></div>
        <div className="min-h-0 flex-1 overflow-hidden">
          {recent.length === 0
            ? <p className="rounded-2xl border border-dashed border-line bg-surface p-4 text-meta text-muted">Nothing saved yet. Tap the plus, paste a link, add a note and a category, and it shows up here.</p>
            : <PinGrid rows={recent} info={info} compact />}
        </div>
      </section>
      <aside className="hidden h-full min-h-0 flex-col gap-3 overflow-hidden md:flex" aria-label="Save something">
        <h2 className="shrink-0 font-display text-xl">Save something</h2>
        <QuickSave compact />
        <Reminders items={reminders} limit={3} now={now} />
      </aside>
    </div>
  );
}
