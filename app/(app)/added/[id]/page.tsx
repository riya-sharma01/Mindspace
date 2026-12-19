import { notFound } from "next/navigation";
import { getAuth } from "@/lib/supabase/server";
import { cardInfo } from "@/lib/thumbs";
import { Cover } from "@/components/pin-grid";
import { CoverPicker } from "@/components/cover-picker";
import { AddDetails } from "@/components/add-details";
import { friendlyLabel } from "@/lib/labels";

export const metadata = { title: "Saved" };

export default async function Added({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ dupe?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, user } = await getAuth();
  const { data } = await supabase.from("resources").select("id,kind,title,source_url").eq("id", id).neq("status", "deleted").maybeSingle();
  if (!data) notFound();
  const r = data as { id: string; kind: string; title: string; source_url: string | null };
  const info = (await cardInfo(supabase, [r])).get(r.id);
  const label = friendlyLabel(r.source_url);
  const noPreview = /^(Instagram|TikTok|Facebook)/.test(label);
  return (
    <div className="mx-auto max-w-lg space-y-5">
      <div className="rise">
        <p className="text-meta font-medium text-success">Saved ✓</p>
        <h1 className="font-display text-3xl leading-tight">Got it.</h1>
        {sp.dupe && <p className="mt-1 text-meta text-muted">You saved this link before. Both copies are kept.</p>}
      </div>
      <div className="rise overflow-hidden rounded-3xl bg-surface shadow-raised" style={{ animationDelay: "80ms" }}>
        {info?.thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={info.thumb} alt="" className="h-40 w-full object-cover" />
        ) : <Cover id={r.id} height={150} label={label || undefined} text={r.title} />}
        <p className="p-4 font-display text-lg leading-snug">{r.title}</p>
      </div>
      {!info?.thumb && (
        <div className="rise rounded-3xl bg-surface p-4 shadow-raised" style={{ animationDelay: "120ms" }}>
          <h2 className="mb-1 font-display text-lg">Make it easy to find</h2>
          <p className="mb-3 text-meta text-muted">{noPreview ? "This site doesn't share a picture. Screenshot the video, then add it here as the cover." : "No picture was available for this link. Add your own if you like."}</p>
          <CoverPicker resourceId={r.id} hasCover={false} disabled={!!user?.is_anonymous} />
        </div>
      )}
      <div className="rise rounded-3xl bg-surface p-4 shadow-raised" style={{ animationDelay: "160ms" }}>
        <h2 className="mb-3 font-display text-lg">Add details, if you like</h2>
        <AddDetails id={r.id} noPreview={noPreview} />
      </div>
    </div>
  );
}
