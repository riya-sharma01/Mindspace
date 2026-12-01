import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { captureText, setStatus, trashResource } from "@/lib/actions";
import { FileCapture } from "@/components/file-capture";
import { Flash } from "@/components/flash";
import { ConfirmButton } from "@/components/confirm-button";
import { SUMMARY_COLS, KIND_LABEL, type Summary } from "@/lib/types";

export const metadata = { title: "Inbox" };

export default async function Inbox({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.from("resources").select(SUMMARY_COLS).eq("status", "inbox").order("created_at", { ascending: false }).limit(100);
  const rows = (data ?? []) as Summary[];
  return (
    <div className="space-y-8">
      <h1 className="text-page">Inbox</h1>
      <Flash ok={sp.ok} error={sp.error} />
      <section className="space-y-4 rounded-panel border border-line bg-surface p-5" aria-labelledby="cap">
        <h2 id="cap" className="text-section">Capture</h2>
        <FileCapture />
        <form action={captureText} className="grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
          <input name="url" className="field sm:col-span-2" placeholder="Paste a link (optional)" aria-label="Link" />
          <textarea name="text" rows={3} className="field sm:col-span-2" placeholder="Or type a snippet or quick thought" aria-label="Text" />
          <input name="title" className="field" placeholder="Title (optional)" aria-label="Title" />
          <input name="reason" className="field" placeholder="Why are you saving this? (optional)" aria-label="Reason for saving" />
          <input name="tags" className="field sm:col-span-2" placeholder="Tags, separated by commas (optional)" aria-label="Tags" />
          <div className="sm:col-span-2"><button className="btn-primary" type="submit">Save to inbox</button></div>
        </form>
      </section>
      <section aria-labelledby="items">
        <h2 id="items" className="mb-3 text-section">To sort ({rows.length})</h2>
        {rows.length === 0 ? (
          <p className="rounded-panel border border-dashed border-line bg-surface p-6 text-body text-muted">Your inbox is empty. Everything you capture lands here until you decide where it belongs.</p>
        ) : (
          <ul className="divide-y divide-line rounded-panel border border-line bg-surface">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <Link href={`/library/${r.id}`} className="min-w-0">
                  <span className="block truncate text-card">{r.title}</span>
                  <span className="text-meta text-muted">{KIND_LABEL[r.kind]} · {new Date(r.created_at).toLocaleDateString()}</span>
                </Link>
                <div className="flex gap-2">
                  <form action={setStatus}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="active" /><input type="hidden" name="back" value="/inbox" />
                    <button className="btn-quiet" type="submit">Keep in library</button></form>
                  <form action={trashResource}><input type="hidden" name="id" value={r.id} />
                    <ConfirmButton message="Move this to the trash? You can restore it later.">Trash</ConfirmButton></form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
