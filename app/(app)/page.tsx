import Link from "next/link";
import { redirect } from "next/navigation";
import { Search } from "lucide-react";
import { getAuth, getDisplayName } from "@/lib/supabase/server";
import { finishReminder, snoozeReminder, toggleDone, revisitHome } from "@/lib/actions";
import { QuickSave } from "@/components/quick-save";
import { PinGrid } from "@/components/pin-grid";
import { cardInfo, type CardInfo } from "@/lib/thumbs";
import { Flash } from "@/components/flash";
import { ItemLink } from "@/components/item-link";
import { Greeting } from "@/components/greeting";
import { getForgotten, whyShown, type Forgotten } from "@/lib/forgotten";
import { SUMMARY_COLS, type Summary } from "@/lib/types";

type Rem = { id: string; title: string; remind_at: string; source_url: string | null };
type Act = { id: string; title: string; next_action: string; source_url: string | null };

// Today: what is due, and what you decided to do next. A sticky note.
function Today({ reminders, actions, limit, now }: { reminders: Rem[]; actions: Act[]; limit: number; now: number }) {
  const remIds = new Set(reminders.map((r) => r.id));
  const entries = [
    ...reminders.map((r) => ({ kind: "rem" as const, ...r })),
    ...actions.filter((a) => !remIds.has(a.id)).map((a) => ({ kind: "act" as const, ...a })),
  ].slice(0, limit);
  if (!entries.length) return null;
  const btn = "min-h-[44px] rounded-full px-2.5 text-[11px] font-bold underline underline-offset-2";
  return (
    <section aria-labelledby="today" className="shrink-0 -rotate-1 bg-[#FFE7A0] px-4 py-3 text-[#2A2118] shadow-[0_8px_14px_rgba(70,50,20,.16)]">
      <h2 id="today" className="mb-1 text-[11px] font-bold uppercase tracking-[0.14em]">Today</h2>
      <ul className="space-y-0.5">
        {entries.map((x) => {
          const due = x.kind === "rem" && new Date(x.remind_at).getTime() <= now;
          return (
            <li key={x.id} className="flex items-center justify-between gap-2">
              <ItemLink id={x.id} url={x.source_url} className="min-w-0 flex-1">
                <span className="block truncate font-hand text-xl leading-tight">{x.kind === "act" ? x.next_action : x.title}{due ? ", due now" : ""}</span>
                {!due && <span className="block truncate text-[11px] opacity-70">{x.kind === "act" ? x.title : new Date(x.remind_at).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}</span>}
              </ItemLink>
              <div className="flex shrink-0">
                {x.kind === "rem" ? (
                  <>
                    <form action={snoozeReminder}><input type="hidden" name="id" value={x.id} /><button className={btn} type="submit">Snooze</button></form>
                    <form action={finishReminder}><input type="hidden" name="id" value={x.id} /><button className={btn} type="submit">Done</button></form>
                  </>
                ) : (
                  <form action={toggleDone}><input type="hidden" name="id" value={x.id} /><input type="hidden" name="back" value="/" /><button className={btn} type="submit">Did it</button></form>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// One saved thing worth another look, with the reason it is shown.
function Revisit({ row, c }: { row: Forgotten; c?: CardInfo }) {
  const tag = c?.tags[0];
  const sm = "inline-flex min-h-[44px] items-center rounded-full px-2.5 text-[12px] hover:bg-bg";
  return (
    <section aria-labelledby="rv" className="shrink-0 rounded-md border-[1.5px] border-dashed border-[#C9B896] bg-surface px-3.5 py-3">
      <h2 id="rv" className="sr-only">Worth another look</h2>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <ItemLink id={row.id} url={row.source_url} className="block truncate font-display text-base">{row.title}</ItemLink>
          <p className="line-clamp-2 font-hand text-lg leading-tight text-accent">{whyShown(row, tag)}</p>
        </div>
        <ItemLink id={row.id} url={row.source_url} className="btn-primary !min-h-[44px] shrink-0 !px-5">Open</ItemLink>
      </div>
      <form action={revisitHome} className="mt-1 flex flex-wrap">
        <input type="hidden" name="id" value={row.id} />
        <button name="kind" value="useful" className={`${sm} font-medium text-accent`} type="submit">Still useful</button>
        <Link href={`/library/${row.id}`} className={`${sm} text-ink`}>Add next step</Link>
        <button name="kind" value="later" className={`${sm} text-muted`} type="submit">Later</button>
        <button name="kind" value="archive" className={`${sm} text-muted`} type="submit">Archive</button>
      </form>
    </section>
  );
}

export default async function Home({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await getAuth();
  const [name, { data: r, error: er }, { data: s, error: es }, forgottenRes, { data: tg }, { data: ac, error: ea }] = await Promise.all([
    getDisplayName(),
    supabase.from("resources").select("id,title,remind_at,source_url").not("remind_at", "is", null).neq("status", "deleted").order("remind_at").limit(8),
    supabase.from("resources").select(SUMMARY_COLS).neq("status", "deleted").order("created_at", { ascending: false }).limit(8),
    getForgotten(supabase, 1),
    supabase.from("tags").select("name").order("name").limit(6),
    supabase.from("resources").select("id,title,next_action,source_url").not("next_action", "is", null).is("done_at", null).neq("status", "deleted").order("updated_at", { ascending: false }).limit(5),
  ]);
  if (!name) redirect("/welcome"); // ask for a name first (never taken from the email address)
  const reminders = (r ?? []) as Rem[];
  const actions = (ac ?? []) as Act[];
  const recent = (s ?? []) as Summary[];
  const revisit = forgottenRes.rows[0];
  const tagNames = ((tg ?? []) as { name: string }[]).map((t) => t.name);
  const now = Date.now();
  const info = await cardInfo(supabase, [...recent, ...(revisit ? [revisit] : [])]);
  const busy = !!revisit && (reminders.length > 0 || actions.length > 0);
  return (
    // One screen: everything on Home fits the window, so there is nothing to scroll.
    <div className="mx-auto h-[calc(100dvh-3.5rem-1.5rem-6rem)] max-w-6xl overflow-hidden md:grid md:h-[calc(100dvh-3.5rem-3rem)] md:grid-cols-[1fr_21rem] md:gap-6">
      <section className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto md:overflow-hidden">
        <Flash ok={sp.ok} error={er || es || ea ? "Some of your saves could not be loaded. Check your connection and refresh." : undefined} />
        <header className="shrink-0"><Greeting name={name} /></header>
        <form action="/library" role="search" className="relative shrink-0">
          <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <input name="q" className="field rounded-full py-2.5 pl-10 shadow-raised" placeholder="Find something you saved" aria-label="Search everything you saved" />
        </form>
        {tagNames.length > 0 && (
          <nav aria-label="Boards" className="hidden shrink-0 gap-x-5 overflow-hidden whitespace-nowrap font-display text-base md:flex">
            <Link href="/library" className="border-b-2 border-accent py-1 text-ink">All</Link>
            {tagNames.map((n) => <Link key={n} href={`/library?tag=${encodeURIComponent(n)}`} className="border-b-2 border-transparent py-1 capitalize text-muted hover:text-ink">{n}</Link>)}
          </nav>
        )}
        <div className="md:hidden"><Today reminders={reminders} actions={actions} limit={2} now={now} /></div>
        {revisit && <Revisit row={revisit} c={info.get(revisit.id)} />}
        <div className={`shrink-0 md:min-h-0 md:flex-1 md:overflow-hidden ${busy ? "hidden md:block" : ""}`}>
          {recent.length === 0
            ? <p className="rounded-2xl border border-dashed border-line bg-surface p-4 text-meta text-muted">Nothing saved yet. Tap the plus, paste a link, and it shows up here.</p>
            : <PinGrid rows={recent} info={info} compact />}
        </div>
      </section>
      <aside className="hidden h-full min-h-0 flex-col gap-3 overflow-hidden md:flex" aria-label="Save something">
        <h2 className="shrink-0 font-display text-xl">Save something</h2>
        <QuickSave compact />
        <Today reminders={reminders} actions={actions} limit={4} now={now} />
      </aside>
    </div>
  );
}
