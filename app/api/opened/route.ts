import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

// Records that the signed-in user opened one of their own items. Idempotent: at most one update every 30 seconds per item.
export async function POST(req: Request) {
  const id = (await req.text()).trim().slice(0, 64);
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new NextResponse(null, { status: 400 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new NextResponse(null, { status: 401 });
  const cutoff = new Date(Date.now() - 30_000).toISOString();
  await supabase.from("resources").update({ last_accessed_at: new Date().toISOString() }).eq("id", id).neq("status", "deleted").or(`last_accessed_at.is.null,last_accessed_at.lt.${cutoff}`);
  return new NextResponse(null, { status: 204 });
}
