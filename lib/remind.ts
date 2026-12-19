// The one rule for reminder times: not more than a minute in the past, not more than a year ahead.
export function parseRemindAt(raw: string | null | undefined, now: number = Date.now()): string | null {
  if (!raw) return null;
  const d = new Date(raw);
  const ms = d.getTime() - now;
  if (Number.isNaN(ms) || ms < -60_000 || ms > 366 * 86_400_000) return null;
  return d.toISOString();
}
