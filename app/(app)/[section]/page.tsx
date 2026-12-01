import { notFound } from "next/navigation";
import { NAV } from "@/components/nav";

export default async function Section({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const item = NAV.find((n) => n.slug === section && n.phase > 1);
  if (!item) notFound();
  return (
    <div className="space-y-4">
      <h1 className="text-page">{item.label}</h1>
      <div className="rounded-panel border border-dashed border-line bg-surface p-8">
        <h2 className="text-card">Not built yet. Planned for Phase {item.phase}.</h2>
        <p className="mt-1 max-w-prose text-body text-muted">{item.blurb}</p>
      </div>
    </div>
  );
}
