import Link from "next/link";

// Saved links open the original page in one click (via /go, which also records that you opened it).
// Everything else opens its details page.
export function ItemLink({ id, url, className, children }: { id: string; url?: string | null; className?: string; children: React.ReactNode }) {
  if (url) return <a href={`/go/${id}`} target="_blank" rel="noopener noreferrer" className={className}>{children}</a>;
  return <Link href={`/library/${id}`} className={className}>{children}</Link>;
}
