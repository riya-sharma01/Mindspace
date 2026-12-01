import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { updateProject, linkResource, unlinkResource } from "@/lib/actions";
import { Flash } from "@/components/flash";
import { PROJECT_STATUS_LABEL, KIND_LABEL, type Project, type Kind } from "@/lib/types";

type Linked = { resources: { id: string; title: string; kind: Kind } | null };

export default async function ProjectPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.from("projects").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const p = data as Project;
  const { data: lk } = await supabase.from("project_resources").select("resources(id,title,kind,status)").eq("project_id", id);
  const linked = ((lk ?? []) as unknown as Linked[]).map((l) => l.resources).filter((r): r is NonNullable<Linked["resources"]> => !!r);
  const { data: all } = await supabase.from("resources").select("id,title").neq("status", "deleted").order("created_at", { ascending: false }).limit(200);
  const available = ((all ?? []) as { id: string; title: string }[]).filter((r) => !linked.some((l) => l.id === r.id));
  const back = `/projects/${id}`;
  return (
    <div className="max-w-2xl space-y-6">
      <Link href="/projects" className="text-meta text-accent underline">All projects</Link>
      <h1 className="text-page">{p.title}</h1>
      <Flash ok={sp.ok} error={sp.error} />
      <form action={updateProject} className="space-y-4 rounded-panel border border-line bg-surface p-5">
        <input type="hidden" name="id" value={p.id} />
        <label className="block text-label">Title<input name="title" defaultValue={p.title} required className="field mt-1" /></label>
        <label className="block text-label">Description<textarea name="description" rows={2} defaultValue={p.description ?? ""} className="field mt-1" /></label>
        <label className="block text-label">Objectives<textarea name="objectives" rows={3} defaultValue={p.objectives ?? ""} className="field mt-1" /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-label">Status<select name="status" defaultValue={p.status} className="field mt-1">{Object.entries(PROJECT_STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label className="block text-label">Target date<input type="date" name="target_date" defaultValue={p.target_date ?? ""} className="field mt-1" /></label>
        </div>
        <button className="btn-primary" type="submit">Save project</button>
      </form>
      <section className="space-y-3 rounded-panel border border-line bg-surface p-5" aria-labelledby="res">
        <h2 id="res" className="text-section">Resources ({linked.length})</h2>
        {linked.length === 0 ? <p className="text-meta text-muted">Nothing added yet.</p> : (
          <ul className="divide-y divide-line">{linked.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 py-2">
              <Link href={`/library/${r.id}`} className="min-w-0 truncate text-body">{r.title} <span className="text-meta text-muted">· {KIND_LABEL[r.kind]}</span></Link>
              <form action={unlinkResource}><input type="hidden" name="project_id" value={p.id} /><input type="hidden" name="resource_id" value={r.id} /><input type="hidden" name="back" value={back} />
                <button className="btn-quiet" type="submit">Remove</button></form>
            </li>))}</ul>
        )}
        {available.length > 0 && (
          <form action={linkResource} className="flex gap-2">
            <input type="hidden" name="project_id" value={p.id} /><input type="hidden" name="back" value={back} />
            <select name="resource_id" className="field" aria-label="Resource to add">{available.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}</select>
            <button className="btn-quiet" type="submit">Add</button>
          </form>
        )}
      </section>
    </div>
  );
}
