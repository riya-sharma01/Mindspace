"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getDueReminders, ackReminders, savePushSubscription } from "@/lib/actions";

// While the app is open, checks every minute and shows a notification for anything that has come due.
export function ReminderWatcher() {
  const router = useRouter();
  useEffect(() => {
    async function tick() {
      if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
      const due = await getDueReminders();
      if (!due.length) return;
      const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
      for (const d of due) {
        const opts = { body: "You saved this to look at later.", tag: d.id, data: { url: `/library/${d.id}` } };
        try { if (reg) await reg.showNotification(`Reminder: ${d.title}`, opts); else new Notification(`Reminder: ${d.title}`, opts); } catch { /* notification not supported here */ }
      }
      await ackReminders(due.map((d) => d.id));
      router.refresh();
    }
    tick();
    const t = setInterval(tick, 60_000);
    return () => clearInterval(t);
  }, [router]);
  return null;
}

function keyBytes(b64: string) {
  const raw = atob((b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export function NotificationSetup() {
  const [perm, setPerm] = useState<string>("unknown");
  useEffect(() => setPerm(typeof Notification === "undefined" ? "unsupported" : Notification.permission), []);
  async function enable() {
    const result = await Notification.requestPermission();
    setPerm(result);
    const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
    if (result === "granted" && key && reg && "PushManager" in window) {
      try {
        const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
        const j = sub.toJSON();
        if (j.endpoint && j.keys) await savePushSubscription({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth });
      } catch { /* push unavailable; in-app reminders still work */ }
    }
  }
  if (perm === "unknown" || perm === "granted") return perm === "granted" ? <p className="text-meta text-muted">Reminders are on for this device.</p> : null;
  if (perm === "unsupported") return <p className="text-meta text-muted">This browser can't show notifications. Reminders will appear on the home screen.</p>;
  if (perm === "denied") return <p className="text-meta text-muted">Notifications are blocked. Allow them in your browser's site settings to get reminders.</p>;
  return <button onClick={enable} className="btn-quiet" type="button">Turn on reminder notifications</button>;
}
