import { createClient } from "@/lib/supabase/server";
import { createNote } from "@/lib/actions";
import { Flash } from "@/components/flash";
import { ResourceList } from "@/components/resource-list";
import { SUMMARY_COLS, type Summary } from "@/lib/types";

export const metadata = { title: "Notes & Ideas" };

export default async function Notes({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.from("resources").select(SUMMARY_COLS).in("kind", ["note", "idea"]).neq("status", "deleted").order("updated_at", { ascending: false }).limit(100);
  const rows = (data ?? []) as Summary[];
  return (
    <div className="space-y-6">
      <h1 className="text-page">Notes & Ideas</h1>
      <Flash ok={sp.ok} error={sp.error} />
      <form action={createNote} className="flex max-w-xl flex-wrap gap-2 rounded-panel border border-line bg-surface p-5">
        <input name="title" className="field min-w-[200px] flex-1" placeholder="Title (optional)" aria-label="Title" />
        <select name="kind" className="field w-auto" aria-label="Type"><option value="note">Note</option><option value="idea">Idea</option></select>
        <button className="btn-primary" type="submit">Create</button>
      </form>
      {rows.length === 0
        ? <p className="rounded-panel border border-dashed border-line bg-surface p-6 text-body text-muted">No notes or ideas yet. Create one above and write in it on the next screen.</p>
        : <ResourceList rows={rows} />}
    </div>
  );
}
