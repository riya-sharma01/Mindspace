"use client";
import { useState } from "react";
import { quickSave } from "@/lib/actions";

const CATS = ["Cooking", "Tech", "Learning", "Fitness", "Fun", "Shopping"];
const REMIND = [["none", "No reminder"], ["1h", "In 1 hour"], ["tonight", "Tonight"], ["tomorrow", "Tomorrow"], ["weekend", "Weekend"], ["custom", "Pick a time"]];
const CHIP = "block cursor-pointer rounded-full border border-line bg-surface px-3.5 py-2 text-meta peer-checked:border-accent peer-checked:bg-accent peer-checked:text-on-accent peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-accent";

function remindAt(kind: string, custom: string): string {
  const now = new Date(), d = new Date();
  if (kind === "1h") return new Date(now.getTime() + 3_600_000).toISOString();
  if (kind === "tonight") { d.setHours(20, 0, 0, 0); return (d <= now ? new Date(now.getTime() + 2 * 3_600_000) : d).toISOString(); }
  if (kind === "tomorrow") { d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); return d.toISOString(); }
  if (kind === "weekend") { d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7)); d.setHours(10, 0, 0, 0); return d.toISOString(); }
  if (kind === "custom" && custom) { const c = new Date(custom); return Number.isNaN(c.getTime()) ? "" : c.toISOString(); }
  return "";
}

export function QuickSave({ defaultUrl = "", defaultNote = "" }: { defaultUrl?: string; defaultNote?: string }) {
  const [kind, setKind] = useState("none");
  const [custom, setCustom] = useState("");
  return (
    <form action={quickSave} className="space-y-5 rounded-panel border border-line bg-surface p-5 shadow-raised">
      <input type="hidden" name="remind_at" value={remindAt(kind, custom)} />
      <label className="block text-label">Link
        <input name="url" defaultValue={defaultUrl} required inputMode="url" autoComplete="off" placeholder="Paste the reel, short or article link" className="field mt-1 text-base" />
      </label>
      <label className="block text-label">Note to future you
        <input name="note" defaultValue={defaultNote} maxLength={200} placeholder="e.g. chicken curry, add less chilli" className="field mt-1" />
      </label>
      <fieldset>
        <legend className="mb-2 text-label">Category</legend>
        <div className="flex flex-wrap gap-2">
          {CATS.map((c) => (<label key={c}><input type="checkbox" name="tags" value={c} className="peer sr-only" /><span className={CHIP}>{c}</span></label>))}
        </div>
        <input name="more_tags" placeholder="Other tags, separated by commas" className="field mt-2" aria-label="Other tags" />
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-label">Remind me</legend>
        <div className="flex flex-wrap gap-2">
          {REMIND.map(([k, l]) => (
            <label key={k}><input type="radio" name="remind_kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="peer sr-only" /><span className={CHIP}>{l}</span></label>
          ))}
        </div>
        {kind === "custom" && <input type="datetime-local" value={custom} onChange={(e) => setCustom(e.target.value)} className="field mt-2 w-auto" aria-label="Reminder time" required />}
      </fieldset>
      <button className="btn-primary w-full sm:w-auto" type="submit">Save</button>
    </form>
  );
}
