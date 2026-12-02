import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getForgotten, FORGOTTEN_DAYS } from "@/lib/forgotten";

export const metadata = { title: "Digital health" };

export default async function Health() {
  const supabase = await createClient();
  const head = { count: "exact", head: true } as const;
  const [a, b, c, d] = await Promise.all([
    supabase.from("resources").select("id", head).neq("status", "deleted"),
    supabase.from("resources").select("id", head).eq("status", "inbox"),
    supabase.from("resources").select("id", head).eq("status", "archived"),
    supabase.from("resources").select("id", head).not("remind_at", "is", null).neq("status", "deleted"),
  ]);
  const [total, inbox, archived, reminders] = [a.count ?? 0, b.count ?? 0, c.count ?? 0, d.count ?? 0];
  const { total: forgotten } = await getForgotten(supabase, 1);
  const { data: all } = await supabase.from("resources").select("id").neq("status", "deleted").limit(2000);
  const { data: tagged } = await supabase.from("resource_tags").select("resource_id").limit(10000);
  const t = new Set(((tagged ?? []) as { resource_id: string }[]).map((x) => x.resource_id));
  const untagged = ((all ?? []) as { id: string }[]).filter((x) => !t.has(x.id)).length;
  const stats: [string, number, string, string?][] = [
    ["Saved items", total, "Everything not in the trash."],
    ["In your inbox", inbox, "Captured files and notes you haven't sorted.", "/inbox"],
    ["Not opened lately", forgotten, `Saved ${FORGOTTEN_DAYS}+ days ago and not opened since.`, "/review"],
    ["Without tags", untagged, "Harder to find later. Add a category or tag.", "/library"],
    ["Pending reminders", reminders, "Reminders you haven't marked done.", "/"],
    ["Archived", archived, "Kept, but out of the way.", "/archive"],
  ];
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div><h1 className="text-page">Digital health</h1>
        <p className="mt-1 text-body text-muted">The real numbers, with no score and no streaks. They only describe what you have saved.</p></div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {stats.map(([label, n, hint, href]) => (
          <li key={label} className="rounded-panel border border-line bg-surface p-4">
            <p className="text-meta text-muted">{label}</p>
            <p className="text-page">{n}</p>
            <p className="text-meta text-muted">{hint}</p>
            {href && <Link href={href} className="mt-2 inline-block text-meta text-accent underline">View</Link>}
          </li>
        ))}
      </ul>
    </div>
  );
}
