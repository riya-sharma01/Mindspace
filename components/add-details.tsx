"use client";
import { useState } from "react";
import Link from "next/link";
import { addDetails } from "@/lib/actions";
import { CATS, REMIND, CHIP, remindAt } from "@/components/quick-save";

// Optional extras after a link is already saved.
export function AddDetails({ id, noPreview }: { id: string; noPreview: boolean }) {
  const [kind, setKind] = useState("none");
  const [custom, setCustom] = useState("");
  return (
    <form action={addDetails} className="space-y-4">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="remind_at" value={remindAt(kind, custom)} />
      <label className="block text-label">A few words so you remember it
        <input name="note" maxLength={200} placeholder={noPreview ? "e.g. chicken curry, less chilli" : "Optional"} className="field mt-1" />
      </label>
      <fieldset><legend className="mb-2 text-label">Category</legend>
        <div className="flex flex-wrap gap-2">{CATS.map((c) => (<label key={c}><input type="checkbox" name="tags" value={c} className="peer sr-only" /><span className={CHIP}>{c}</span></label>))}</div>
      </fieldset>
      <fieldset><legend className="mb-2 text-label">Remind me</legend>
        <div className="flex flex-wrap gap-2">{REMIND.map(([k, l]) => (<label key={k}><input type="radio" name="remind_kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="peer sr-only" /><span className={CHIP}>{l}</span></label>))}</div>
        {kind === "custom" && <input type="datetime-local" value={custom} onChange={(e) => setCustom(e.target.value)} className="field mt-2 w-auto" aria-label="Reminder time" required />}
      </fieldset>
      <div className="flex flex-wrap gap-2"><button className="btn-primary" type="submit">Save details</button><Link href="/" className="btn-quiet">Skip, I&apos;m done</Link></div>
    </form>
  );
}
