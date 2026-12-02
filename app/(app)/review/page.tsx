import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getForgotten, daysAgo, FORGOTTEN_DAYS } from "@/lib/forgotten";
import { ItemLink } from "@/components/item-link";
import { markStillUseful, notNow, setStatus } from "@/lib/actions";

export const metadata = { title: "Review" };
type Dup = { id: string; title: string; source_url: string };

export default async function Review() {
  const supabase = await createClient();
  const { rows, total } = await getForgotten(supabase, 10);
  const { data } = await supabase.from("resources").select("id,title,source_url").not("source_url", "is", null).neq("status", "deleted").limit(1000);
  const groups = new Map<string, Dup[]>();
  for (const d of (data ?? []) as Dup[]) groups.set(d.source_url, [...(groups.get(d.source_url) ?? []), d]);
  const dups = [...groups.values()].filter((g) => g.length > 1);
  return (
    <div className="mx-auto max-w-2xl space-y-10">
      <div>
        <h1 className="text-page">Review</h1>
        <p className="mt-1 text-body text-muted">Things worth another look. Nothing here is changed or deleted until you choose.</p>
      </div>
      <section aria-labelledby="ft">
        <h2 id="ft" className="mb-1 text-section">Forgotten treasures</h2>
        <p className="mb-3 text-meta text-muted">Saved things you haven't opened in {FORGOTTEN_DAYS}+ days{total > rows.length ? ` (showing ${rows.length} of ${total})` : ""}.</p>
        {rows.length === 0 ? (
          <p className="rounded-panel border border-dashed border-line bg-surface p-6 text-body text-muted">Nothing is gathering dust. Items you save will appear here if you haven't opened them for {FORGOTTEN_DAYS} days.</p>
        ) : (
          <ul className="space-y-3">
            {rows.map((r) => (
              <li key={r.id} className="rounded-panel border border-line bg-surface p-4">
                <ItemLink id={r.id} url={r.source_url} className="block text-card hover:text-accent">{r.title}</ItemLink>
                <p className="mt-0.5 text-meta text-muted">Why you're seeing this: saved {daysAgo(r.created_at)} days ago{r.last_accessed_at ? `, last opened ${daysAgo(r.last_accessed_at)} days ago` : " and never opened"}.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <ItemLink id={r.id} url={r.source_url} className="btn-primary">Open</ItemLink>
                  {r.source_url && <Link href={`/library/${r.id}`} className="btn-quiet">Details</Link>}
                  <form action={markStillUseful}><input type="hidden" name="id" value={r.id} /><button className="btn-quiet" type="submit">Still useful</button></form>
                  <form action={setStatus}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="archived" /><input type="hidden" name="back" value="/review" /><button className="btn-quiet" type="submit">Archive</button></form>
                  <form action={notNow}><input type="hidden" name="id" value={r.id} /><button className="btn-quiet" type="submit">Not now</button></form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="dup">
        <h2 id="dup" className="mb-1 text-section">Possible duplicates</h2>
        <p className="mb-3 text-meta text-muted">Links saved more than once. Open each and trash the extra yourself; nothing is removed automatically.</p>
        {dups.length === 0 ? <p className="text-body text-muted">No duplicate links found.</p> : (
          <ul className="space-y-3">{dups.map((g) => (
            <li key={g[0].source_url} className="rounded-panel border border-line bg-surface p-4">
              <p className="mb-2 break-all text-meta text-muted">{g[0].source_url}</p>
              <div className="flex flex-wrap gap-2">{g.map((d) => <Link key={d.id} href={`/library/${d.id}`} className="btn-quiet">{d.title.slice(0, 40)}</Link>)}</div>
            </li>))}</ul>
        )}
      </section>
    </div>
  );
}
