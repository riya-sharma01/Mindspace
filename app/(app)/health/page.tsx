import Link from "next/link";
import { getAuth } from "@/lib/supabase/server";
import { getForgotten, FORGOTTEN_DAYS } from "@/lib/forgotten";

export const metadata = { title: "Digital health" };

export default async function Health() {
  const { supabase } = await getAuth();
  const [{ data }, forgottenRes] = await Promise.all([supabase.rpc("health_stats"), getForgotten(supabase, 1)]);
  const h = ((data ?? []) as { total: number; inbox: number; archived: number; reminders: number; untagged: number }[])[0] ?? { total: 0, inbox: 0, archived: 0, reminders: 0, untagged: 0 };
  const [total, inbox, archived, reminders, untagged, forgotten] = [Number(h.total), Number(h.inbox), Number(h.archived), Number(h.reminders), Number(h.untagged), forgottenRes.total];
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
