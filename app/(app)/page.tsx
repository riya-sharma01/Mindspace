import Link from "next/link";
import { Search, Bell } from "lucide-react";
import { getAuth } from "@/lib/supabase/server";
import { finishReminder, snoozeReminder, toggleDone, revisitHome } from "@/lib/actions";
import { QuickSave } from "@/components/quick-save";
import { PinGrid, Cover } from "@/components/pin-grid";
import { cardInfo, type CardInfo } from "@/lib/thumbs";
import { Flash } from "@/components/flash";
import { ItemLink } from "@/components/item-link";
import { Greeting } from "@/components/greeting";
import { getForgotten, whyShown, type Forgotten } from "@/lib/forgotten";
import { friendlyLabel } from "@/lib/labels";
import { SUMMARY_COLS, type Summary } from "@/lib/types";

type Rem = { id: string; title: string; remind_at: string; source_url: string | null };
type Act = { id: string; title: string; next_action: string; source_url: string | null };

// Today: what is due, and what you decided to do next.
function Today({ reminders, actions, limit, now }: { reminders: Rem[]; actions: Act[]; limit: number; now: number }) {
  const remIds = new Set(reminders.map((r) => r.id));
  const entries = [
    ...reminders.map((r) => ({ kind: "rem" as const, ...r })),
    ...actions.filter((a) => !remIds.has(a.id)).map((a) => ({ kind: "act" as const, ...a })),
  ].slice(0, limit);
  if (!entries.length) return null;
  return (
    <section aria-labelledby="today" className="shrink-0">
      <h2 id="today" className="mb-1.5 flex items-center gap-1.5 text-label"><Bell size={14} aria-hidden />Today</h2>
      <ul className="divide-y divide-line rounded-2xl bg-surface shadow-raised">
        {entries.map((x) => {
          const due = x.kind === "rem" && new Date(x.remind_at).getTime() <= now;
          return (
            <li key={x.id} className="flex items-center justify-between gap-2 px-3 py-2">
              <ItemLink id={x.id} url={x.source_url} className="min-w-0">
                <span className="block truncate text-meta font-medium">{x.kind === "act" ? x.next_action : x.title}</span>
                <span className={`block truncate text-[11px] ${due ? "font-medium text-warning" : "text-muted"}`}>
                  {x.kind === "act" ? x.title : due ? "Due now" : new Date(x.remind_at).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}
                </span>
              </ItemLink>
              <div className="flex shrink-0 gap-1">
                {x.kind === "rem" ? (
                  <>
                    <form action={snoozeReminder}><input type="hidden" name="id" value={x.id} /><button className="rounded-full px-2.5 py-2 text-[11px] text-muted hover:bg-bg" type="submit">Snooze</button></form>
                    <form action={finishReminder}><input type="hidden" name="id" value={x.id} /><button className="rounded-full px-2.5 py-2 text-[11px] text-accent hover:bg-bg" type="submit">Done</button></form>
                  </>
                ) : (
                  <form action={toggleDone}><input type="hidden" name="id" value={x.id} /><input type="hidden" name="back" value="/" /><button className="rounded-full px-2.5 py-2 text-[11px] text-accent hover:bg-bg" type="submit">Did it</button></form>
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
  return (
    <section aria-labelledby="rv" className="shrink-0 overflow-hidden rounded-2xl bg-surface shadow-raised">
      <div className="flex gap-3 p-3">
        <div className="w-16 shrink-0 overflow-hidden rounded-xl">
          {c?.thumb ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.thumb} alt="" className="h-16 w-16 object-cover" />
          ) : <Cover id={row.id} height={64} tag={tag} />}
        </div>
        <div className="min-w-0">
          <h2 id="rv" className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-accent">Worth another look</h2>
          <ItemLink id={row.id} url={row.source_url} className="block truncate font-display text-base">{row.title}</ItemLink>
          <p className="line-clamp-2 text-[11px] italic text-muted">{whyShown(row, tag)}{friendlyLabel(row.source_url) ? ` ${friendlyLabel(row.source_url)}.` : ""}</p>
        </div>
      </div>
      <form action={revisitHome} className="flex flex-wrap gap-1 border-t border-line px-2 py-1.5">
        <input type="hidden" name="id" value={row.id} />
        <button name="kind" value="useful" className="rounded-full px-3 py-2 text-[12px] font-medium text-accent hover:bg-bg" type="submit">Still useful</button>
        <Link href={`/library/${row.id}`} className="rounded-full px-3 py-2 text-[12px] text-ink hover:bg-bg">Add next step</Link>
        <button name="kind" value="later" className="rounded-full px-3 py-2 text-[12px] text-muted hover:bg-bg" type="submit">Later</button>
        <button name="kind" value="archive" className="rounded-full px-3 py-2 text-[12px] text-muted hover:bg-bg" type="submit">Archive</button>
      </form>
    </section>
  );
}

export default async function Home({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const sp = await searchParams;
  const { supabase, user } = await getAuth();
  const [{ data: r }, { data: s }, forgottenRes, { data: tg }, { data: ac }] = await Promise.all([
    supabase.from("resources").select("id,title,remind_at,source_url").not("remind_at", "is", null).neq("status", "deleted").order("remind_at").limit(8),
    supabase.from("resources").select(SUMMARY_COLS).neq("status", "deleted").order("created_at", { ascending: false }).limit(8),
    getForgotten(supabase, 1),
    supabase.from("tags").select("name").order("name").limit(6),
    supabase.from("resources").select("id,title,next_action,source_url").not("next_action", "is", null).is("done_at", null).neq("status", "deleted").order("updated_at", { ascending: false }).limit(5),
  ]);
  const reminders = (r ?? []) as Rem[];
  const actions = (ac ?? []) as Act[];
  const recent = (s ?? []) as Summary[];
  const revisit = forgottenRes.rows[0];
  const tagNames = ((tg ?? []) as { name: string }[]).map((t) => t.name);
  const name = user?.email?.split("@")[0] ?? "there";
  const now = Date.now();
  const dueNow = reminders.filter((x) => new Date(x.remind_at).getTime() <= now).length;
  const info = await cardInfo(supabase, [...recent, ...(revisit ? [revisit] : [])]);
  const busy = !!revisit && (reminders.length > 0 || actions.length > 0);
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
              {dueNow > 0 ? `${dueNow} thing${dueNow === 1 ? " is" : "s are"} due.` : actions.length > 0 ? `${actions.length} next step${actions.length === 1 ? "" : "s"} waiting.` : "Nothing urgent today."}
            </p>
          </div>
        </header>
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
        <div className={`min-h-0 flex-1 overflow-hidden ${busy ? "hidden md:block" : ""}`}>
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
