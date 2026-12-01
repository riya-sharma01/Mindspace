import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { createProject } from "@/lib/actions";
import { Flash } from "@/components/flash";
import { PROJECT_STATUS_LABEL, type Project } from "@/lib/types";

export const metadata = { title: "Projects" };

export default async function Projects({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.from("projects").select("*").order("created_at", { ascending: false });
  const rows = (data ?? []) as Project[];
  return (
    <div className="space-y-6">
      <h1 className="text-page">Projects</h1>
      <Flash ok={sp.ok} error={sp.error} />
      <form action={createProject} className="grid max-w-xl gap-3 rounded-panel border border-line bg-surface p-5">
        <input name="title" required className="field" placeholder="Project title" aria-label="Project title" />
        <textarea name="description" rows={2} className="field" placeholder="What is this project about? (optional)" aria-label="Description" />
        <div><button className="btn-primary" type="submit">Create project</button></div>
      </form>
      {rows.length === 0 ? (
        <p className="rounded-panel border border-dashed border-line bg-surface p-6 text-body text-muted">No projects yet. Create one, then add resources from your library without copying any files.</p>
      ) : (
        <ul className="divide-y divide-line rounded-panel border border-line bg-surface">
          {rows.map((p) => (
            <li key={p.id}><Link href={`/projects/${p.id}`} className="block p-4">
              <span className="block text-card">{p.title}</span>
              <span className="text-meta text-muted">{PROJECT_STATUS_LABEL[p.status]}{p.target_date ? ` · target ${p.target_date}` : ""}</span>
            </Link></li>
          ))}
        </ul>
      )}
    </div>
  );
}
