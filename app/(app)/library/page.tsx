import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ResourceList } from "@/components/resource-list";
import { SUMMARY_COLS, STATUS_LABEL, STATUS_VALUES, KIND_LABEL, type Summary } from "@/lib/types";

export const metadata = { title: "My Library" };
const PAGE = 20;

export default async function Library({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; kind?: string; view?: string; page?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const page = Math.max(1, Number(sp.page) || 1);
  const view = sp.view === "grid" ? "grid" : "list";
  let query = supabase.from("resources").select(SUMMARY_COLS, { count: "exact" }).neq("status", "deleted");
  const q = (sp.q ?? "").replace(/[%,()*\\]/g, " ").trim();
  if (q) {
    const { data: t } = await supabase.from("tags").select("id").ilike("name", `%${q}%`);
    const tagIds = ((t ?? []) as { id: string }[]).map((x) => x.id);
    let ids: string[] = [];
    if (tagIds.length) {
      const { data: rt } = await supabase.from("resource_tags").select("resource_id").in("tag_id", tagIds);
      ids = ((rt ?? []) as { resource_id: string }[]).map((x) => x.resource_id);
    }
    const parts = [`title.ilike.%${q}%`, `description.ilike.%${q}%`, `source_url.ilike.%${q}%`, `body.ilike.%${q}%`];
    if (ids.length) parts.push(`id.in.(${ids.join(",")})`);
    query = query.or(parts.join(","));
  }
  if (sp.status && STATUS_VALUES.includes(sp.status)) query = query.eq("status", sp.status);
  if (sp.kind && sp.kind in KIND_LABEL) query = query.eq("kind", sp.kind);
  const { data, count } = await query.order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  const rows = (data ?? []) as Summary[];
  const total = count ?? 0;
  const link = (over: Record<string, string>) => {
    const p = new URLSearchParams({ ...(sp as Record<string, string>), ...over });
    return `/library?${p.toString()}`;
  };
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-page">Saved</h1>
        <div className="flex gap-2 text-meta">
          <Link className={view === "list" ? "btn-primary" : "btn-quiet"} href={link({ view: "list" })}>List</Link>
          <Link className={view === "grid" ? "btn-primary" : "btn-quiet"} href={link({ view: "grid" })}>Grid</Link>
        </div>
      </div>
      <form className="grid gap-3 sm:grid-cols-4" role="search">
        <input name="q" defaultValue={sp.q ?? ""} className="field sm:col-span-2" placeholder="Search notes, links, tags and titles" aria-label="Search library" />
        <select name="status" defaultValue={sp.status ?? ""} className="field" aria-label="Status"><option value="">Any status</option>{STATUS_VALUES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select>
        <select name="kind" defaultValue={sp.kind ?? ""} className="field" aria-label="Type"><option value="">Any type</option>{Object.entries(KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <input type="hidden" name="view" value={view} />
        <button className="btn-quiet sm:col-span-4 sm:w-fit" type="submit">Apply filters</button>
      </form>
      {rows.length === 0 ? (
        <p className="rounded-panel border border-dashed border-line bg-surface p-6 text-body text-muted">{q || sp.status || sp.kind ? "Nothing matches those filters." : "Your library is empty. Capture something in the Inbox to get started."}</p>
      ) : <ResourceList rows={rows} view={view} />}
      <div className="flex items-center justify-between text-meta text-muted">
        <span>{total} item{total === 1 ? "" : "s"}</span>
        <span className="flex gap-2">
          {page > 1 && <Link className="btn-quiet" href={link({ page: String(page - 1) })}>Previous</Link>}
          {page * PAGE < total && <Link className="btn-quiet" href={link({ page: String(page + 1) })}>Next</Link>}
        </span>
      </div>
    </div>
  );
}
