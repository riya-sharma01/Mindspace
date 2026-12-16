import Link from "next/link";
import { getAuth } from "@/lib/supabase/server";
import { BY_TAG, PALS } from "@/components/pin-grid";

export const metadata = { title: "Boards" };
type Row = { tags: { name: string } | null; resources: { done_at: string | null; status: string } | null };
const hash = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

export default async function Boards() {
  const { supabase } = await getAuth();
  const [{ data }, all] = await Promise.all([
    supabase.from("resource_tags").select("tags(name),resources(done_at,status)").limit(3000),
    supabase.from("resources").select("id", { count: "exact", head: true }).neq("status", "deleted"),
  ]);
  const m = new Map<string, { total: number; done: number }>();
  for (const r of (data ?? []) as unknown as Row[]) {
    if (!r.tags || !r.resources || r.resources.status === "deleted") continue;
    const e = m.get(r.tags.name) ?? { total: 0, done: 0 };
    e.total++;
    if (r.resources.done_at) e.done++;
    m.set(r.tags.name, e);
  }
  const boards = [...m.entries()].sort((a, b) => b[1].total - a[1].total);
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div><h1 className="font-display text-3xl">Boards</h1><p className="text-meta text-muted">Your categories, and how much you&apos;ve actually done.</p></div>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <li className="rise"><Link href="/library" className="flex h-32 flex-col justify-between rounded-3xl bg-gradient-accent p-4 text-on-accent shadow-raised active:scale-[.98]"><span className="font-display text-xl">All saved</span><span className="text-meta">{all.count ?? 0} items</span></Link></li>
        {boards.map(([name, v], i) => {
          const p = BY_TAG[name.toLowerCase()] ?? PALS[hash(name) % 4];
          return (
            <li key={name} className="rise" style={{ animationDelay: `${(i + 1) * 50}ms` }}>
              <Link href={`/library?tag=${encodeURIComponent(name)}`} className="flex h-32 flex-col justify-between rounded-3xl p-4 shadow-raised active:scale-[.98]" style={{ background: `linear-gradient(160deg, ${p.bg}, ${p.b})`, color: "#1F1A33" }}>
                <span className="font-display text-xl capitalize">{name}</span>
                <span>
                  <span className="text-meta">{v.done} of {v.total} done</span>
                  <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-white/60"><span className="block h-full rounded-full" style={{ width: `${v.total ? (v.done / v.total) * 100 : 0}%`, background: p.a }} /></span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {boards.length === 0 && <p className="rounded-2xl border border-dashed border-line bg-surface p-5 text-meta text-muted">No boards yet. Tag a save with a category such as Cooking and it appears here with your progress.</p>}
    </div>
  );
}
