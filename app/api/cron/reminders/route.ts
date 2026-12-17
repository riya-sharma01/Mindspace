import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import * as webpush from "web-push";

export const dynamic = "force-dynamic";
type Due = { id: string; owner_id: string; title: string; reminder_attempts: number };
type Sub = { id: string; endpoint: string; p256dh: string; auth: string };

// Called once a minute by a scheduler (POST preferred; GET kept so an existing pg_net job keeps working).
// Each due reminder is claimed by exactly one run (database function claim_due_reminders), sent to every registered device,
// and marked as reminded only if at least one device received it. Failures are retried up to 5 times, one minute apart.
async function handle(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key, NEXT_PUBLIC_VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: priv } = process.env;
  if (!url || !key || !pub || !priv) return NextResponse.json({ error: "not configured" }, { status: 503 });
  webpush.setVapidDetails(`mailto:${process.env.VAPID_CONTACT ?? "admin@example.com"}`, pub, priv);
  const admin = createClient(url, key, { auth: { persistSession: false } });
  const { data, error } = await admin.rpc("claim_due_reminders", { p_limit: 100 });
  if (error) { console.error("claim_due_reminders failed", error.message); return NextResponse.json({ error: "claim failed" }, { status: 500 }); }
  const claimed = (data ?? []) as Due[];
  const subsByOwner = new Map<string, Sub[]>();
  let sent = 0, failed = 0, waiting = 0;
  for (const d of claimed) {
    if (!subsByOwner.has(d.owner_id)) {
      const { data: s } = await admin.from("push_subscriptions").select("id,endpoint,p256dh,auth").eq("owner_id", d.owner_id);
      subsByOwner.set(d.owner_id, (s ?? []) as Sub[]);
    }
    const subs = subsByOwner.get(d.owner_id) ?? [];
    if (!subs.length) { // no device registered for push: leave it for the in-app reminder and release the claim
      await admin.from("resources").update({ reminder_claimed_at: null }).eq("id", d.id);
      waiting++;
      continue;
    }
    let ok = false;
    for (const s of subs) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({ title: `Reminder: ${d.title}`, body: "You saved this to look at later.", url: `/library/${d.id}`, tag: d.id }), { TTL: 3600 });
        ok = true;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await admin.from("push_subscriptions").delete().eq("id", s.id); // device is gone
        else console.error("push failed", code ?? "no status");
      }
    }
    if (ok) { await admin.from("resources").update({ reminded_at: new Date().toISOString(), reminder_claimed_at: null, reminder_attempts: 0 }).eq("id", d.id); sent++; }
    else { await admin.from("resources").update({ reminder_claimed_at: null, reminder_attempts: d.reminder_attempts + 1 }).eq("id", d.id); failed++; }
  }
  return NextResponse.json({ claimed: claimed.length, sent, failed, waiting });
}
export const GET = handle;
export const POST = handle;
