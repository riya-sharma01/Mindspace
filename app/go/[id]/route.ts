import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const origin = new URL(req.url).origin;
  const detail = NextResponse.redirect(new URL(`/library/${id}`, origin));
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.redirect(new URL("/library", origin));
  const supabase = await createClient();
  const { data } = await supabase.from("resources").select("source_url").eq("id", id).neq("status", "deleted").maybeSingle();
  const raw = (data as { source_url: string | null } | null)?.source_url;
  if (!raw) return detail;
  let target: URL;
  try { target = new URL(raw); } catch { return detail; }
  if (!["http:", "https:"].includes(target.protocol)) return detail;
  await supabase.from("resources").update({ last_accessed_at: new Date().toISOString() }).eq("id", id);
  return NextResponse.redirect(target);
}
