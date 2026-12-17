import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { saveShared } from "@/lib/actions";

export const dynamic = "force-dynamic";
const enc = encodeURIComponent;

// Android share sheet (POST). Saving happens here, never on a GET. Saving the same link twice within 10 minutes is a no-op.
export async function POST(req: Request) {
  const origin = new URL(req.url).origin;
  const go = (path: string) => NextResponse.redirect(new URL(path, origin), 303);
  if (Number(req.headers.get("content-length") ?? 0) > 20_000) return NextResponse.json({ error: "too large" }, { status: 413 });
  let f: FormData;
  try { f = await req.formData(); } catch { return go(`/share?error=${enc("Could not read what was shared.")}`); }
  const val = (k: string) => (typeof f.get(k) === "string" ? String(f.get(k)) : "");
  const found = [val("url"), val("text")].join(" ").slice(0, 4000).match(/https?:\/\/\S+/)?.[0];
  if (!found) return go(`/share?error=${enc("No link found in what was shared.")}`);
  const title = val("title").slice(0, 300);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return go(`/login?next=${enc(`/share?url=${enc(found)}${title ? `&title=${enc(title)}` : ""}`)}`);
  const r = await saveShared({ url: found });
  return go(r.ok ? `/added/${r.id}${r.dupe ? "?dupe=1" : ""}` : `/share?error=${enc(r.error)}`);
}
