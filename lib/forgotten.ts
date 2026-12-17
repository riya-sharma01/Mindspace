import type { createClient } from "@/lib/supabase/server";

export type Forgotten = { id: string; title: string; kind: string; source_url: string | null; created_at: string; last_accessed_at: string | null };
export const FORGOTTEN_DAYS = 14;

// Saved things you have not opened in a while. "Not now" hides an item for 30 days; nothing is ever changed automatically.
export async function getForgotten(supabase: Awaited<ReturnType<typeof createClient>>, limit: number) {
  const cutoff = new Date(Date.now() - FORGOTTEN_DAYS * 86_400_000).toISOString();
  const now = new Date().toISOString();
  const { data, count } = await supabase.from("resources").select("id,title,kind,source_url,created_at,last_accessed_at", { count: "exact" })
    .in("status", ["active", "useful", "needs_review"])
    .or(`last_accessed_at.lt.${cutoff},and(last_accessed_at.is.null,created_at.lt.${cutoff})`)
    .or(`dismissed_until.is.null,dismissed_until.lt.${now}`)
    .order("created_at", { ascending: true }).limit(limit);
  return { rows: (data ?? []) as Forgotten[], total: count ?? 0 };
}
// A plain-language reason built only from facts we know (never invented).
export function whyShown(r: { created_at: string; last_accessed_at: string | null }, tag?: string): string {
  const base = r.last_accessed_at ? `You last opened it ${daysAgo(r.last_accessed_at)} days ago` : `Saved ${daysAgo(r.created_at)} days ago and never opened`;
  return `${base}${tag ? `, tagged ${tag}` : ""}.`;
}
export const daysAgo = (iso: string) => Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 86_400_000));
