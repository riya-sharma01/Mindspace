import { notFound, redirect } from "next/navigation";
import { createClient, getAuth } from "@/lib/supabase/server";
import { setCoverColor, toggleDone, refreshPreview, updateResource, trashResource } from "@/lib/actions";
import { ReminderField } from "@/components/reminder-field";
import { OpenedPing } from "@/components/opened-ping";
import { CoverPicker } from "@/components/cover-picker";
import { COVER_COLORS, COVER_COLOR_KEYS } from "@/lib/covers";
import { Flash } from "@/components/flash";
import { ConfirmButton } from "@/components/confirm-button";
import { KIND_LABEL, STATUS_LABEL, STATUS_VALUES, IDEA_LABEL, type Resource, type FileRow } from "@/lib/types";

type Full = Resource & {
  files: FileRow[];
  resource_tags: { tags: { name: string } | null }[];
};

export default async function ResourcePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const guest = !!(await getAuth()).user?.is_anonymous;
  const { data } = await supabase.from("resources").select("*, files(*), resource_tags(tags(name))").eq("id", id).maybeSingle();
  if (!data) notFound();
  const r = data as Full;
  if (r.status === "deleted") redirect("/trash");

  const file = r.kind === "file" ? r.files[0] : undefined;
  const hasCover = r.kind !== "file" && r.files.some((f) => (f.mime_type ?? "").startsWith("image/"));
  let downloadUrl: string | undefined;
  if (file) {
    const { data: s } = await supabase.storage.from("resources").createSignedUrl(file.storage_path, 300, { download: file.file_name });
    downloadUrl = s?.signedUrl;
  }
  const tags = r.resource_tags.map((t) => t.tags?.name).filter(Boolean).join(", ");

  const hasBody = r.kind !== "file" && r.kind !== "link" ? true : r.kind === "link";

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <p className="text-meta text-muted">{KIND_LABEL[r.kind]} · added {new Date(r.created_at).toLocaleDateString()}</p>
        <h1 className="text-page">{r.title}</h1>
      </div>
      <OpenedPing id={r.id} />
      <Flash ok={sp.ok} error={sp.error} />
      <form action={toggleDone}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="back" value={`/library/${r.id}`} /><button className={r.done_at ? "btn-quiet" : "btn-primary"} type="submit">{r.done_at ? "Done ✓ (tap to undo)" : "Mark as done"}</button></form>
      {r.source_url && <p className="text-body"><a href={r.source_url} target="_blank" rel="noopener noreferrer" className="break-all text-accent underline">{r.source_url}</a></p>}
      {file && (
        <p className="text-body">
          {file.file_name} · {(file.size_bytes / 1024 / 1024).toFixed(2)} MB
          {downloadUrl && <> · <a href={downloadUrl} className="text-accent underline">Download</a></>}
        </p>
      )}
      {r.kind !== "file" && (
        <section className="space-y-3 rounded-panel border border-line bg-surface p-5" aria-labelledby="cov">
          <h2 id="cov" className="text-section">Cover</h2>
          <p className="text-meta text-muted">Make this easy to spot among your saves. Add a screenshot or picture, or pick a colour for the cover card.</p>
          <CoverPicker resourceId={r.id} hasCover={hasCover} disabled={guest} />
          <form action={setCoverColor} className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="id" value={r.id} />
            <span className="text-meta text-muted">Colour</span>
            {COVER_COLOR_KEYS.map((k) => (
              <button key={k} name="color" value={k} type="submit" aria-label={COVER_COLORS[k].label} title={COVER_COLORS[k].label}
                className={`h-9 w-9 rounded-full border-2 ${r.cover_color === k ? "border-ink" : "border-transparent"}`} style={{ background: COVER_COLORS[k].bg }} />
            ))}
            <button name="color" value="" type="submit" className="btn-quiet !min-h-[36px]">Auto</button>
          </form>
          {r.source_url && <form action={refreshPreview}><input type="hidden" name="id" value={r.id} /><button className="btn-quiet" type="submit">Refresh preview</button></form>}
        </section>
      )}
      <form action={updateResource} className="space-y-4 rounded-panel border border-line bg-surface p-5">
        <input type="hidden" name="id" value={r.id} />
        <label className="block text-label">Title<input name="title" defaultValue={r.title} required className="field mt-1" /></label>
        <label className="block text-label">Description<textarea name="description" rows={2} defaultValue={r.description ?? ""} className="field mt-1" /></label>
        {hasBody && <label className="block text-label">{r.kind === "link" ? "Notes about this link" : "Content"}<textarea name="body" rows={r.kind === "link" ? 3 : 12} defaultValue={r.body ?? ""} className="field mt-1 font-[inherit]" /></label>}
        <ReminderField initial={r.remind_at} />
        <label className="block text-label">Next action<input name="next_action" maxLength={300} defaultValue={r.next_action ?? ""} placeholder="e.g. cook this on Saturday" className="field mt-1" /></label>
        <label className="block text-label">My takeaway<textarea name="takeaway" rows={2} maxLength={1000} defaultValue={r.takeaway ?? ""} placeholder="What did you learn or decide?" className="field mt-1" /></label>
        <label className="block text-label">Why you saved it<input name="reason" defaultValue={r.reason ?? ""} className="field mt-1" /></label>
        <label className="block text-label">Tags (comma separated)<input name="tags" defaultValue={tags} className="field mt-1" /></label>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block text-label">Status<select name="status" defaultValue={r.status} className="field mt-1">{STATUS_VALUES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select></label>
          <label className="block text-label">Priority<select name="priority" defaultValue={r.priority} className="field mt-1"><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option></select></label>
          <label className="block text-label">Review date<input type="date" name="review_date" defaultValue={r.review_date ?? ""} className="field mt-1" /></label>
        </div>
        {r.kind === "idea" && <label className="block text-label">Idea stage<select name="idea_status" defaultValue={r.idea_status ?? "raw"} className="field mt-1">{Object.entries(IDEA_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>}
        <button className="btn-primary" type="submit">Save changes</button>
      </form>

      <form action={trashResource}>
        <input type="hidden" name="id" value={r.id} />
        <ConfirmButton message="Move this to the trash? You can restore it later.">Move to trash</ConfirmButton>
      </form>
    </div>
  );
}
