import Link from "next/link";
import { Search, Bell } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { finishReminder, snoozeReminder } from "@/lib/actions";
import { QuickSave } from "@/components/quick-save";
import { NotificationSetup } from "@/components/reminders";
import { PinGrid } from "@/components/pin-grid";
import { cardInfo } from "@/lib/thumbs";
import { Flash } from "@/components/flash";
import { ItemLink } from "@/components/item-link";
import { Greeting } from "@/components/greeting";
import { getForgotten } from "@/lib/forgotten";
import { SUMMARY_COLS, type Summary } from "@/lib/types";

type Rem = { id: string; title: string; remind_at: string; source_url: string | null };

export default async function Home({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: r } = await supabase.from("resources").select("id,title,remind_at,source_url").not("remind_at", "is", null).neq("status", "deleted").order("remind_at").limit(8);
  const { data: s } = await supabase.from("resources").select(SUMMARY_COLS).neq("status", "deleted").order("created_at", { ascending: false }).limit(8);
  const { total: forgotten } = await getForgotten(supabase, 1);
  const reminders = (r ?? []) as Rem[];
  const { data: { user } } = await supabase.auth.getUser();
  const name = user?.email?.split("@")[0] ?? "there";
  const dueNow = reminders.filter((x) => new Date(x.remind_at).getTime() <= Date.now()).length;
  const { data: tg } = await supabase.from("tags").select("name").order("name").limit(8);
  const tagNames = ((tg ?? []) as { name: string }[]).map((t) => t.name);
  const recent = (s ?? []) as Summary[];
  const now = Date.now();
  const info = await cardInfo(supabase, (s ?? []) as Summary[]);
  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <Flash ok={sp.ok} />
      <header>
        <Greeting name={name} />
        <p className="mt-2 font-display text-lg italic text-accent">{dueNow > 0 ? `${dueNow} thing${dueNow === 1 ? " is" : "s are"} waiting for you.` : "Everything is in its place."}</p>
      </header>
      <form action="/library" role="search" className="relative">
        <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
        <input name="q" className="field rounded-full py-3 pl-10 shadow-raised" placeholder="Find something you saved" aria-label="Search everything you saved" />
      </form>
      {tagNames.length > 0 && (
        <nav aria-label="Boards" className="-mt-2 flex flex-wrap gap-x-6 gap-y-1 font-display text-lg">
          <Link href="/library" className="border-b-2 border-accent py-2 text-ink">All</Link>
          {tagNames.map((n) => <Link key={n} href={`/library?tag=${encodeURIComponent(n)}`} className="border-b-2 border-transparent py-2 capitalize text-muted hover:text-ink">{n}</Link>)}
        </nav>
      )}
      <section aria-labelledby="save" className="mx-auto max-w-2xl"><h2 id="save" className="mb-3 text-section">Save something</h2><QuickSave /></section>
      {reminders.length > 0 && (
        <section aria-labelledby="rem">
          <h2 id="rem" className="mb-3 flex items-center gap-2 text-section"><Bell size={18} aria-hidden />Reminders</h2>
          <ul className="divide-y divide-line rounded-panel border border-line bg-surface">
            {reminders.map((x) => {
              const due = new Date(x.remind_at).getTime() <= now;
              return (
                <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <ItemLink id={x.id} url={x.source_url} className="min-w-0">
                    <span className="block truncate text-card">{x.title}</span>
                    <span className={`text-meta ${due ? "font-medium text-warning" : "text-muted"}`}>{due ? "Due now" : new Date(x.remind_at).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}</span>
                  </ItemLink>
                  <div className="flex gap-2">
                    <form action={snoozeReminder}><input type="hidden" name="id" value={x.id} /><button className="btn-quiet" type="submit">Snooze 1h</button></form>
                    <form action={finishReminder}><input type="hidden" name="id" value={x.id} /><button className="btn-quiet" type="submit">Done</button></form>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {forgotten > 0 && (
        <Link href="/review" className="block rounded-panel border border-line bg-surface p-4 hover:border-accent">
          <span className="text-card">{forgotten} saved thing{forgotten === 1 ? "" : "s"} you haven't opened in a while</span>
          <span className="block text-meta text-muted">Take a quick look, keep what's useful, archive the rest.</span>
        </Link>
      )}
      <NotificationSetup />
      <section aria-labelledby="recent">
        <h2 id="recent" className="mb-3 text-section">Recently saved</h2>
        {recent.length === 0
          ? <ol className="space-y-3 rounded-panel border border-dashed border-line bg-surface p-6 text-body text-muted">
            <li><span className="text-ink">1. Save.</span> Paste a link above, or share a reel or short straight to Mindspace from your phone.</li>
            <li><span className="text-ink">2. Label.</span> Tap a category and add a short note to your future self.</li>
            <li><span className="text-ink">3. Find.</span> Search, or tap a category in Saved. Pick a reminder and we'll nudge you.</li>
          </ol>
          : <PinGrid rows={recent} info={info} />}
      </section>
    </div>
  );
}
