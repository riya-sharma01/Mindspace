import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import * as webpush from "web-push";

export const dynamic = "force-dynamic";
type Due = { id: string; owner_id: string; title: string };
type Sub = { id: string; endpoint: string; p256dh: string; auth: string };

// Called once a minute by a scheduler. Sends a push for every due reminder, then marks it as reminded.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key, NEXT_PUBLIC_VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: priv } = process.env;
  if (!url || !key || !pub || !priv) return NextResponse.json({ error: "not configured" }, { status: 503 });
  webpush.setVapidDetails(`mailto:${process.env.VAPID_CONTACT ?? "admin@example.com"}`, pub, priv);
  const admin = createClient(url, key, { auth: { persistSession: false } });
  const { data } = await admin.from("resources").select("id,owner_id,title").not("remind_at", "is", null)
    .lte("remind_at", new Date().toISOString()).is("reminded_at", null).neq("status", "deleted").limit(200);
  const due = (data ?? []) as Due[];
  const subsByOwner = new Map<string, Sub[]>();
  let sent = 0;
  for (const d of due) {
    if (!subsByOwner.has(d.owner_id)) {
      const { data: s } = await admin.from("push_subscriptions").select("id,endpoint,p256dh,auth").eq("owner_id", d.owner_id);
      subsByOwner.set(d.owner_id, (s ?? []) as Sub[]);
    }
    let ok = false;
    for (const s of subsByOwner.get(d.owner_id) ?? []) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({ title: `Reminder: ${d.title}`, body: "You saved this to look at later.", url: `/library/${d.id}`, tag: d.id }));
        ok = true;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await admin.from("push_subscriptions").delete().eq("id", s.id);
      }
    }
    if (ok) { await admin.from("resources").update({ reminded_at: new Date().toISOString() }).eq("id", d.id); sent++; }
  }
  return NextResponse.json({ due: due.length, sent });
}
