"use client";
import { useEffect, useState } from "react";

export function SwRegister() {
  const [update, setUpdate] = useState<ServiceWorkerRegistration | null>(null);
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").then((reg) => {
      reg.addEventListener("updatefound", () => {
        const w = reg.installing;
        w?.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) setUpdate(reg); });
      });
    }).catch(() => {});
    let reloaded = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (!reloaded) { reloaded = true; location.reload(); } });
  }, []);
  if (!update) return null;
  return (
    <div role="status" className="fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-panel border border-line bg-elevated px-4 py-3 text-meta shadow-raised md:bottom-6">
      A new version of Mindspace is ready.
      <button className="btn-primary !min-h-[32px]" onClick={() => update.waiting?.postMessage("SKIP_WAITING")}>Update now</button>
    </div>
  );
}
