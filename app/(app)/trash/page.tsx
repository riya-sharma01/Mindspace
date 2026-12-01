import { createClient } from "@/lib/supabase/server";
import { restoreResource, deleteForever } from "@/lib/actions";
import { Flash } from "@/components/flash";
import { ConfirmButton } from "@/components/confirm-button";
import { KIND_LABEL, type Kind } from "@/lib/types";

export const metadata = { title: "Trash" };
type Row = { id: string; title: string; kind: Kind; deleted_at: string | null };

export default async function Trash({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.from("resources").select("id,title,kind,deleted_at").eq("status", "deleted").order("deleted_at", { ascending: false });
  const rows = (data ?? []) as Row[];
  return (
    <div className="space-y-6">
      <h1 className="text-page">Trash</h1>
      <Flash ok={sp.ok} error={sp.error} />
      {rows.length === 0 ? (
        <p className="rounded-panel border border-dashed border-line bg-surface p-6 text-body text-muted">Trash is empty. Deleted items stay here until you restore them or delete them permanently.</p>
      ) : (
        <ul className="divide-y divide-line rounded-panel border border-line bg-surface">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <span className="min-w-0"><span className="block truncate text-card">{r.title}</span>
                <span className="text-meta text-muted">{KIND_LABEL[r.kind]}{r.deleted_at ? ` · deleted ${new Date(r.deleted_at).toLocaleDateString()}` : ""}</span></span>
              <div className="flex gap-2">
                <form action={restoreResource}><input type="hidden" name="id" value={r.id} /><button className="btn-quiet" type="submit">Restore</button></form>
                <form action={deleteForever}><input type="hidden" name="id" value={r.id} />
                  <ConfirmButton message="Delete this permanently? The file and its record cannot be recovered.">Delete permanently</ConfirmButton></form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
