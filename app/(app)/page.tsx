import Link from "next/link";
import { Search, Bell } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { finishReminder, snoozeReminder } from "@/lib/actions";
import { QuickSave } from "@/components/quick-save";
import { NotificationSetup } from "@/components/reminders";
import { ResourceList } from "@/components/resource-list";
import { Flash } from "@/components/flash";
import { SUMMARY_COLS, type Summary } from "@/lib/types";

type Rem = { id: string; title: string; remind_at: string };

export default async function Home({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: r } = await supabase.from("resources").select("id,title,remind_at").not("remind_at", "is", null).neq("status", "deleted").order("remind_at").limit(8);
  const { data: s } = await supabase.from("resources").select(SUMMARY_COLS).neq("status", "deleted").order("created_at", { ascending: false }).limit(6);
  const reminders = (r ?? []) as Rem[];
  const recent = (s ?? []) as Summary[];
  const now = Date.now();
  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <Flash ok={sp.ok} />
      <form action="/library" role="search" className="relative">
        <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
        <input name="q" className="field pl-10" placeholder="Find something you saved" aria-label="Search everything you saved" />
      </form>
      <section aria-labelledby="save"><h2 id="save" className="mb-3 text-section">Save something</h2><QuickSave /></section>
      {reminders.length > 0 && (
        <section aria-labelledby="rem">
          <h2 id="rem" className="mb-3 flex items-center gap-2 text-section"><Bell size={18} aria-hidden />Reminders</h2>
          <ul className="divide-y divide-line rounded-panel border border-line bg-surface">
            {reminders.map((x) => {
              const due = new Date(x.remind_at).getTime() <= now;
              return (
                <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <Link href={`/library/${x.id}`} className="min-w-0">
                    <span className="block truncate text-card">{x.title}</span>
                    <span className={`text-meta ${due ? "font-medium text-warning" : "text-muted"}`}>{due ? "Due now" : new Date(x.remind_at).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}</span>
                  </Link>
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
      <NotificationSetup />
      <section aria-labelledby="recent">
        <h2 id="recent" className="mb-3 text-section">Recently saved</h2>
        {recent.length === 0
          ? <p className="rounded-panel border border-dashed border-line bg-surface p-6 text-body text-muted">Nothing saved yet. Paste a link above, pick a category and a reminder, and it will show up here.</p>
          : <ResourceList rows={recent} />}
      </section>
    </div>
  );
}
