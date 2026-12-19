"use client";
import { useEffect, useState } from "react";

const toLocalInput = (iso: string) => {
  const d = new Date(iso), p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

// Set, change or clear a reminder. The time is read in the browser's time zone and sent as a precise UTC time.
export function ReminderField({ initial }: { initial: string | null }) {
  const [local, setLocal] = useState("");
  useEffect(() => { if (initial) setLocal(toLocalInput(initial)); }, [initial]);
  const t = local ? new Date(local) : null;
  const iso = t && !Number.isNaN(t.getTime()) ? t.toISOString() : "";
  return (
    <div>
      <label htmlFor="remind-local" className="block text-label">Reminder</label>
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <input id="remind-local" type="datetime-local" value={local} onChange={(e) => setLocal(e.target.value)} className="field w-auto" />
        {local && <button type="button" onClick={() => setLocal("")} className="btn-quiet">Clear reminder</button>}
      </div>
      <input type="hidden" name="remind_at" value={iso} />
      <input type="hidden" name="clear_remind" value={local ? "" : "1"} />
    </div>
  );
}
