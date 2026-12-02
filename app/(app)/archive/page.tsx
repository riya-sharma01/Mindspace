import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { setStatus, trashResource } from "@/lib/actions";
import { ConfirmButton } from "@/components/confirm-button";
import { SUMMARY_COLS, type Summary } from "@/lib/types";

export const metadata = { title: "Archive" };

export default async function Archive() {
  const supabase = await createClient();
  const { data } = await supabase.from("resources").select(SUMMARY_COLS).eq("status", "archived").order("created_at", { ascending: false }).limit(200);
  const rows = (data ?? []) as Summary[];
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div><h1 className="text-page">Archive</h1><p className="mt-1 text-body text-muted">Kept but out of the way. Restore anything, any time.</p></div>
      {rows.length === 0 ? <p className="rounded-panel border border-dashed border-line bg-surface p-6 text-body text-muted">Nothing archived. Use Archive in Review for things you want to keep but not see.</p> : (
        <ul className="divide-y divide-line rounded-panel border border-line bg-surface">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <Link href={`/library/${r.id}`} className="min-w-0 truncate text-card">{r.title}</Link>
              <div className="flex gap-2">
                <form action={setStatus}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="active" /><input type="hidden" name="back" value="/archive" /><button className="btn-quiet" type="submit">Restore</button></form>
                <form action={trashResource}><input type="hidden" name="id" value={r.id} /><ConfirmButton message="Move this to the trash? You can restore it later.">Trash</ConfirmButton></form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
