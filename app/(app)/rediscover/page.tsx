import { getAuth } from "@/lib/supabase/server";
import { cardInfo, type CardInfo } from "@/lib/thumbs";
import { Cover } from "@/components/pin-grid";
import { RediscoverDeck } from "@/components/rediscover-deck";
import { friendlyLabel } from "@/lib/labels";
import { whyShown } from "@/lib/forgotten";
import { SUMMARY_COLS, type Summary } from "@/lib/types";

export const metadata = { title: "Rediscover" };

function Face({ r, c }: { r: Summary; c?: CardInfo }) {
  const tag = c?.tags[0];
  return (
    <div className="select-none overflow-hidden rounded-3xl bg-surface shadow-raised">
      {c?.thumb ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={c.thumb} alt="" draggable={false} className="h-56 w-full object-cover" />
      ) : <Cover id={r.id} height={224} tag={tag} label={friendlyLabel(r.source_url) || undefined} />}
      <div className="space-y-1 p-4">
        {tag && <p className="text-[10.5px] font-bold uppercase tracking-[0.1em] text-muted">{tag}</p>}
        <p className="font-display text-xl leading-snug">{r.title}</p>
        {r.description && <p className="line-clamp-3 text-meta text-muted">{r.description}</p>}
        <p className="text-[11px] italic text-muted">Why you&apos;re seeing this: {whyShown(r, tag)}</p>
      </div>
    </div>
  );
}

export default async function Rediscover() {
  const { supabase } = await getAuth();
  const nowIso = new Date().toISOString();
  const { data } = await supabase.from("resources").select(SUMMARY_COLS).in("status", ["active", "useful", "needs_review"]).is("done_at", null)
    .or(`dismissed_until.is.null,dismissed_until.lt.${nowIso}`).order("last_accessed_at", { ascending: true, nullsFirst: true }).limit(12);
  const rows = (data ?? []) as Summary[];
  const info = await cardInfo(supabase, rows);
  return (
    <div className="space-y-4">
      <div className="text-center"><h1 className="font-display text-3xl">Rediscover</h1><p className="text-meta text-muted">Your oldest unopened saves, one at a time.</p></div>
      <RediscoverDeck items={rows.map((r) => ({ id: r.id, href: r.source_url && /^https?:\/\//i.test(r.source_url) ? r.source_url : `/library/${r.id}`, external: !!r.source_url && /^https?:\/\//i.test(r.source_url), node: <Face r={r} c={info.get(r.id)} /> }))} />
    </div>
  );
}
