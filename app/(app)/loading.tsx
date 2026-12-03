export default function Loading() {
  return (
    <div className="mx-auto max-w-5xl animate-pulse space-y-6" aria-busy="true" aria-label="Loading">
      <div className="h-10 w-2/3 rounded-2xl bg-tint" />
      <div className="h-5 w-1/3 rounded-xl bg-tint" />
      <div className="columns-2 gap-4 md:columns-3">
        {[140, 100, 170, 120, 150, 110].map((h, i) => <div key={i} className="mb-4 break-inside-avoid rounded-3xl bg-tint" style={{ height: h }} />)}
      </div>
    </div>
  );
}
