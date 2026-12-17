import Link from "next/link";
import { QuickSave } from "@/components/quick-save";
import { Flash } from "@/components/flash";
import { saveSharedForm } from "@/lib/actions";

export const metadata = { title: "Save" };

// Viewing this page never writes anything. Saving happens when you press Save (a POST).
export default async function Share({ searchParams }: { searchParams: Promise<{ url?: string; text?: string; title?: string; error?: string }> }) {
  const sp = await searchParams;
  const shared = [sp.url, sp.text].filter(Boolean).join(" ").slice(0, 4000);
  const url = shared.match(/https?:\/\/\S+/)?.[0];
  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 py-8 pb-24">
      <div className="flex items-center justify-between"><h1 className="text-page">Save for later</h1><Link href="/" className="text-meta text-accent underline">Home</Link></div>
      <Flash error={sp.error} />
      {url && (
        <form action={saveSharedForm} className="rise space-y-3 rounded-3xl bg-surface p-4 shadow-raised">
          <p className="text-label">Save this link?</p>
          <p className="break-all text-meta text-muted">{url}</p>
          <input type="hidden" name="url" value={url} />
          <button className="btn-primary" type="submit">Save now</button>
        </form>
      )}
      <QuickSave defaultUrl={shared} defaultNote={sp.title && !/https?:\/\//.test(sp.title) ? sp.title : ""} />
    </main>
  );
}
