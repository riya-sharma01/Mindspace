import type { createClient } from "@/lib/supabase/server";

type Sb = Awaited<ReturnType<typeof createClient>>;
export type CardInfo = { thumb?: string; tags: string[] };

// YouTube thumbnails come straight from the video id (no server fetch of user URLs). Other sites rarely allow previews.
export function ytId(u: string | null): string | null {
  if (!u) return null;
  try {
    const x = new URL(u), h = x.hostname.replace(/^(www\.|m\.)/, "");
    if (h === "youtu.be") return x.pathname.slice(1).split("/")[0] || null;
    if (h === "youtube.com") {
      if (x.pathname === "/watch") return x.searchParams.get("v");
      const m = x.pathname.match(/^\/(shorts|embed|live)\/([\w-]{6,})/);
      return m ? m[2] : null;
    }
  } catch { /* not a URL */ }
  return null;
}

export async function cardInfo(supabase: Sb, rows: { id: string; kind: string; source_url: string | null }[]): Promise<Map<string, CardInfo>> {
  const out = new Map<string, CardInfo>();
  for (const r of rows) { const y = ytId(r.source_url); out.set(r.id, { tags: [], thumb: y ? `https://i.ytimg.com/vi/${y}/hqdefault.jpg` : undefined }); }
  if (!rows.length) return out;
  const fileIds = rows.filter((r) => r.kind === "file").map((r) => r.id);
  const filesQuery: PromiseLike<{ data: unknown }> = fileIds.length
    ? supabase.from("files").select("resource_id,storage_path").in("resource_id", fileIds).like("mime_type", "image/%")
    : Promise.resolve({ data: [] });
  const [{ data: rt }, { data: f }] = await Promise.all([
    supabase.from("resource_tags").select("resource_id,tags(name)").in("resource_id", rows.map((r) => r.id)),
    filesQuery,
  ]);
  for (const t of (rt ?? []) as unknown as { resource_id: string; tags: { name: string } | null }[]) if (t.tags) out.get(t.resource_id)?.tags.push(t.tags.name);
  const files = (f ?? []) as { resource_id: string; storage_path: string }[];
  if (files.length) {
    const { data: s } = await supabase.storage.from("resources").createSignedUrls(files.map((x) => x.storage_path), 3600);
    (s ?? []).forEach((x, i) => { const c = out.get(files[i].resource_id); if (x.signedUrl && c) c.thumb = x.signedUrl; });
  }
  return out;
}
