import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { updateResource, trashResource, linkResource, unlinkResource } from "@/lib/actions";
import { Flash } from "@/components/flash";
import { ConfirmButton } from "@/components/confirm-button";
import { KIND_LABEL, STATUS_LABEL, STATUS_VALUES, IDEA_LABEL, type Resource, type FileRow } from "@/lib/types";

type Full = Resource & {
  files: FileRow[];
  resource_tags: { tags: { name: string } | null }[];
  project_resources: { projects: { id: string; title: string } | null }[];
};

export default async function ResourcePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.from("resources").select("*, files(*), resource_tags(tags(name)), project_resources(projects(id,title))").eq("id", id).maybeSingle();
  if (!data) notFound();
  const r = data as Full;
  if (r.status === "deleted") redirect("/trash");
  await supabase.from("resources").update({ last_accessed_at: new Date().toISOString() }).eq("id", id);

  const file = r.files[0];
  let downloadUrl: string | undefined;
  if (file) {
    const { data: s } = await supabase.storage.from("resources").createSignedUrl(file.storage_path, 300, { download: file.file_name });
    downloadUrl = s?.signedUrl;
  }
  const linked = r.project_resources.map((p) => p.projects).filter((p): p is { id: string; title: string } => !!p);
  const { data: pj } = await supabase.from("projects").select("id,title").neq("status", "archived").order("title");
  const available = ((pj ?? []) as { id: string; title: string }[]).filter((p) => !linked.some((l) => l.id === p.id));
  const tags = r.resource_tags.map((t) => t.tags?.name).filter(Boolean).join(", ");
  const back = `/library/${id}`;
  const hasBody = r.kind !== "file" && r.kind !== "link" ? true : r.kind === "link";

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <p className="text-meta text-muted">{KIND_LABEL[r.kind]} · added {new Date(r.created_at).toLocaleDateString()}</p>
        <h1 className="text-page">{r.title}</h1>
      </div>
      <Flash ok={sp.ok} error={sp.error} />
      {r.source_url && <p className="text-body"><a href={r.source_url} target="_blank" rel="noopener noreferrer" className="break-all text-accent underline">{r.source_url}</a></p>}
      {file && (
        <p className="text-body">
          {file.file_name} · {(file.size_bytes / 1024 / 1024).toFixed(2)} MB
          {downloadUrl && <> · <a href={downloadUrl} className="text-accent underline">Download</a></>}
        </p>
      )}
      <form action={updateResource} className="space-y-4 rounded-panel border border-line bg-surface p-5">
        <input type="hidden" name="id" value={r.id} />
        <label className="block text-label">Title<input name="title" defaultValue={r.title} required className="field mt-1" /></label>
        <label className="block text-label">Description<textarea name="description" rows={2} defaultValue={r.description ?? ""} className="field mt-1" /></label>
        {hasBody && <label className="block text-label">{r.kind === "link" ? "Notes about this link" : "Content"}<textarea name="body" rows={r.kind === "link" ? 3 : 12} defaultValue={r.body ?? ""} className="field mt-1 font-[inherit]" /></label>}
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

      <section className="space-y-3 rounded-panel border border-line bg-surface p-5" aria-labelledby="proj">
        <h2 id="proj" className="text-section">Projects</h2>
        {linked.length === 0 ? <p className="text-meta text-muted">Not in any project yet.</p> : (
          <ul className="space-y-2">{linked.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 text-body">
              <a href={`/projects/${p.id}`} className="text-accent underline">{p.title}</a>
              <form action={unlinkResource}><input type="hidden" name="project_id" value={p.id} /><input type="hidden" name="resource_id" value={r.id} /><input type="hidden" name="back" value={back} />
                <button className="btn-quiet" type="submit">Remove</button></form>
            </li>))}</ul>
        )}
        {available.length > 0 && (
          <form action={linkResource} className="flex gap-2">
            <input type="hidden" name="resource_id" value={r.id} /><input type="hidden" name="back" value={back} />
            <select name="project_id" className="field" aria-label="Project">{available.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select>
            <button className="btn-quiet" type="submit">Add</button>
          </form>
        )}
      </section>

      <form action={trashResource}>
        <input type="hidden" name="id" value={r.id} />
        <ConfirmButton message="Move this to the trash? You can restore it later.">Move to trash</ConfirmButton>
      </form>
    </div>
  );
}
