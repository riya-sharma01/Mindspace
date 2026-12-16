"use client";
import { useState } from "react";
import { quickSave } from "@/lib/actions";
import { enqueue } from "@/lib/offline-queue";

export const CATS = ["Cooking", "Tech", "Learning", "Fitness", "Fun", "Shopping"];
export const REMIND = [["none", "No reminder"], ["1h", "In 1 hour"], ["tonight", "Tonight"], ["tomorrow", "Tomorrow"], ["weekend", "Weekend"], ["custom", "Pick a time"]];
export const CHIP = "block cursor-pointer rounded-full border border-line bg-surface px-3.5 py-2 text-meta peer-checked:border-ink peer-checked:bg-ink peer-checked:text-bg peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-accent";

export function remindAt(kind: string, custom: string): string {
  const now = new Date(), d = new Date();
  if (kind === "1h") return new Date(now.getTime() + 3_600_000).toISOString();
  if (kind === "tonight") { d.setHours(20, 0, 0, 0); return (d <= now ? new Date(now.getTime() + 2 * 3_600_000) : d).toISOString(); }
  if (kind === "tomorrow") { d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); return d.toISOString(); }
  if (kind === "weekend") { d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7)); d.setHours(10, 0, 0, 0); return d.toISOString(); }
  if (kind === "custom" && custom) { const c = new Date(custom); return Number.isNaN(c.getTime()) ? "" : c.toISOString(); }
  return "";
}

export function QuickSave({ defaultUrl = "", defaultNote = "", compact = false }: { defaultUrl?: string; defaultNote?: string; compact?: boolean }) {
  const chipCls = compact ? CHIP.replace("px-3.5 py-2", "px-3 py-1.5") : CHIP;
  const [kind, setKind] = useState("none");
  const [custom, setCustom] = useState("");
  const [msg, setMsg] = useState("");
  const [link, setLink] = useState(defaultUrl);
  const noPreview = /instagram\.com|tiktok\.com|facebook\.com|fb\.watch/i.test(link);
  // With no connection, keep the save on this phone and sync it later.
  async function offlineSubmit(e: React.FormEvent<HTMLFormElement>) {
    if (navigator.onLine) return;
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form), raw = String(f.get("url") ?? "");
    const url = raw.match(/https?:\/\/\S+/)?.[0] ?? raw.trim();
    if (!/^https?:\/\//.test(url)) { setMsg("Paste a full link starting with http:// or https://."); return; }
    try {
      await enqueue({ url, note: String(f.get("note") ?? "").trim(), remind_at: String(f.get("remind_at") ?? ""), queued_at: new Date().toISOString(),
        tags: [...f.getAll("tags").map(String), ...String(f.get("more_tags") ?? "").split(",")].map((s) => s.trim()).filter(Boolean) });
      window.dispatchEvent(new Event("ms-queue-changed"));
      setMsg("Saved on this phone. It will sync when you're back online.");
      form.reset(); setKind("none");
    } catch { setMsg("Could not save on this phone. Try again when you're online."); }
  }
  return (
    <form action={quickSave} onSubmit={offlineSubmit} className={compact ? "space-y-3 rounded-3xl bg-surface p-3.5 shadow-raised" : "space-y-5 rounded-3xl bg-surface p-4 shadow-raised sm:p-5"}>
      <input type="hidden" name="remind_at" value={remindAt(kind, custom)} />
      <label className="block text-label">Link
        <input name="url" defaultValue={defaultUrl} onChange={(e) => setLink(e.target.value)} required inputMode="url" autoComplete="off" placeholder="Paste the reel, short or article link" className="field mt-1 text-base" />
      </label>
      <label className="block text-label">Note to future you
        <input name="note" defaultValue={defaultNote} maxLength={200} placeholder="e.g. chicken curry, add less chilli" className="field mt-1" />
      </label>
      {noPreview && <p className="-mt-2 text-meta text-accent">This site doesn't share a preview. A few words here is how you'll recognise it later.</p>}
      <fieldset>
        <legend className="mb-2 text-label">Category</legend>
        <div className="flex flex-wrap gap-2">
          {CATS.map((c) => (<label key={c}><input type="checkbox" name="tags" value={c} className="peer sr-only" /><span className={chipCls}>{c}</span></label>))}
        </div>
        {!compact && <input name="more_tags" placeholder="Other tags, separated by commas" className="field mt-2" aria-label="Other tags" />}
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-label">Remind me</legend>
        <div className="flex flex-wrap gap-2">
          {REMIND.map(([k, l]) => (
            <label key={k}><input type="radio" name="remind_kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="peer sr-only" /><span className={chipCls}>{l}</span></label>
          ))}
        </div>
        {kind === "custom" && <input type="datetime-local" value={custom} onChange={(e) => setCustom(e.target.value)} className="field mt-2 w-auto" aria-label="Reminder time" required />}
      </fieldset>
      <button className="btn-primary w-full sm:w-auto" type="submit">Save</button>
      {msg && <p role="status" className="text-meta text-muted">{msg}</p>}
    </form>
  );
}
