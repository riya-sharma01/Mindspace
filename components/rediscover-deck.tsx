"use client";
import { useState } from "react";
import Link from "next/link";
import { rediscoverAct } from "@/lib/actions";

type Item = { id: string; href: string; external: boolean; node: React.ReactNode };
type Act = "keep" | "archive" | "today" | "done";

export function RediscoverDeck({ items }: { items: Item[] }) {
  const [i, setI] = useState(0);
  const [dx, setDx] = useState(0);
  const [start, setStart] = useState<number | null>(null);
  const [fly, setFly] = useState<number | null>(null);
  const cur = items[i];

  function act(kind: Act) {
    if (!cur || fly !== null) return;
    setFly(kind === "archive" ? -420 : 420);
    void rediscoverAct(cur.id, kind);
    setTimeout(() => { setI((n) => n + 1); setFly(null); setDx(0); }, 220);
  }
  function up() {
    if (start === null) return;
    const d = dx;
    setStart(null);
    if (d > 90) act("keep"); else if (d < -90) act("archive"); else setDx(0);
  }

  if (!cur) {
    return (
      <div className="rise mx-auto max-w-sm rounded-3xl bg-surface p-8 text-center shadow-raised">
        <h2 className="font-display text-2xl">That&apos;s everything for now.</h2>
        <p className="mt-2 text-meta text-muted">Come back after you&apos;ve saved a few more things.</p>
        <Link href="/" className="btn-primary mt-5">Back home</Link>
      </div>
    );
  }
  const x = fly ?? dx;
  return (
    <div className="mx-auto max-w-sm space-y-4">
      <p className="text-center text-meta text-muted">{i + 1} of {items.length} · swipe right to keep, left to archive</p>
      <div style={{ transform: `translateX(${x}px) rotate(${x / 24}deg)`, transition: start === null ? "transform .22s ease" : "none", opacity: fly !== null ? 0.3 : 1, touchAction: "pan-y" }}
        onPointerDown={(e) => { setStart(e.clientX); (e.target as Element).setPointerCapture?.(e.pointerId); }}
        onPointerMove={(e) => { if (start !== null) setDx(e.clientX - start); }} onPointerUp={up} onPointerCancel={up}>
        {cur.node}
      </div>
      <div className="text-center">
        {cur.external
          ? <a href={cur.href} target="_blank" rel="noopener noreferrer" className="btn-quiet" onClick={() => { try { navigator.sendBeacon("/api/opened", cur.id); } catch { /* not critical */ } }}>Open original</a>
          : <Link href={cur.href} className="btn-quiet">Open</Link>}
      </div>
      <div className="grid grid-cols-4 gap-2">
        {([["archive", "Archive"], ["today", "Do it today"], ["done", "Did it"], ["keep", "Keep"]] as [Act, string][]).map(([k, l]) => (
          <button key={k} type="button" onClick={() => act(k)} className={`min-h-[48px] rounded-2xl px-1 text-[12px] font-medium ${k === "keep" ? "bg-gradient-accent text-on-accent" : "bg-surface text-ink shadow-raised"}`}>{l}</button>
        ))}
      </div>
    </div>
  );
}
