"use client";
import Link from "next/link";

// Saved links open the original page directly in a new tab; the open is recorded with a small POST.
// Everything else opens its details page.
export function ItemLink({ id, url, className, children }: { id: string; url?: string | null; className?: string; children: React.ReactNode }) {
  const safe = url && /^https?:\/\//i.test(url) ? url : null;
  if (!safe) return <Link href={`/library/${id}`} className={className}>{children}</Link>;
  return (
    <a href={safe} target="_blank" rel="noopener noreferrer" className={className} onClick={() => { try { navigator.sendBeacon("/api/opened", id); } catch { /* not critical */ } }}>{children}</a>
  );
}
