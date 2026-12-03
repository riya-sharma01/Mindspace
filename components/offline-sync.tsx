"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { allQueued, removeQueued } from "@/lib/offline-queue";
import { saveQueued } from "@/lib/actions";

// Sends saves that were made offline once the phone is back online, and shows what is waiting.
export function OfflineSync() {
  const router = useRouter();
  const [pending, setPending] = useState(0);
  const [online, setOnline] = useState(true);
  const busy = useRef(false);

  const refresh = useCallback(async () => { try { setPending((await allQueued()).length); } catch { /* storage unavailable */ } }, []);
  const sync = useCallback(async () => {
    if (busy.current || !navigator.onLine) return;
    busy.current = true;
    try {
      for (const it of await allQueued()) {
        const res = await saveQueued({ url: it.url, note: it.note, tags: it.tags, remind_at: it.remind_at });
        if ((res.ok || res.retry === false) && it.id !== undefined) await removeQueued(it.id);
      }
    } catch { /* try again next time */ } finally { busy.current = false; await refresh(); router.refresh(); }
  }, [refresh, router]);

  useEffect(() => {
    setOnline(navigator.onLine); refresh(); sync();
    const on = () => { setOnline(true); sync(); }, off = () => setOnline(false), vis = () => { if (document.visibilityState === "visible") sync(); };
    window.addEventListener("online", on); window.addEventListener("offline", off); window.addEventListener("ms-queue-changed", refresh); document.addEventListener("visibilitychange", vis);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); window.removeEventListener("ms-queue-changed", refresh); document.removeEventListener("visibilitychange", vis); };
  }, [refresh, sync]);

  if (online && pending === 0) return null;
  return (
    <div role="status" className="fixed left-1/2 top-3 z-50 -translate-x-1/2 rounded-full bg-ink px-4 py-2 text-meta text-bg shadow-raised">
      {!online && "You're offline. "}{pending > 0 ? `${pending} save${pending === 1 ? "" : "s"} waiting to sync.` : "Saves will sync later."}
    </div>
  );
}
