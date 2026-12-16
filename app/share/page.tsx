import { redirect } from "next/navigation";
import Link from "next/link";
import { QuickSave } from "@/components/quick-save";
import { Flash } from "@/components/flash";
import { saveShared } from "@/lib/actions";

export const metadata = { title: "Save" };

export default async function Share({ searchParams }: { searchParams: Promise<{ url?: string; text?: string; title?: string; error?: string }> }) {
  const sp = await searchParams;
  const shared = [sp.url, sp.text].filter(Boolean).join(" ");
  let error = sp.error;
  // Shared from another app: save straight away, then offer to add details.
  if (!error && /https?:\/\/\S+/.test(shared)) {
    const r = await saveShared({ url: shared });
    if (r.ok) redirect(`/added/${r.id}${r.dupe ? "?dupe=1" : ""}`);
    error = r.error;
  }
  return (
    <main className="mx-auto max-w-xl px-4 py-8 pb-24">
      <div className="mb-4 flex items-center justify-between"><h1 className="text-page">Save for later</h1><Link href="/" className="text-meta text-accent underline">Home</Link></div>
      <div className="mb-4"><Flash error={error} /></div>
      <QuickSave defaultUrl={shared} defaultNote={sp.title && !/https?:\/\//.test(sp.title) ? sp.title : ""} />
    </main>
  );
}
