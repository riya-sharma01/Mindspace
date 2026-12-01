export function Flash({ ok, error }: { ok?: string; error?: string }) {
  if (error) return <p role="alert" className="rounded-ctl border border-danger p-3 text-meta text-danger">{error}</p>;
  if (ok) return <p role="status" className="rounded-ctl border border-line bg-surface p-3 text-meta text-success">{ok}</p>;
  return null;
}
