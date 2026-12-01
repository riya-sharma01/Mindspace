import { createClient } from "@/lib/supabase/server";

export default async function Home() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const name = user?.email?.split("@")[0] ?? "there";
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-page">Welcome, {name}</h1>
        <p className="mt-1 max-w-prose text-body text-muted">Your workspace is set up. Capturing and organizing resources arrives in the next build phase.</p>
      </div>
      <section aria-labelledby="empty" className="rounded-panel border border-dashed border-line bg-surface p-8">
        <h2 id="empty" className="text-card">Nothing saved yet</h2>
        <p className="mt-1 max-w-prose text-body text-muted">When you start saving files, links and notes, recent items, pending reviews and Forgotten Treasures will appear here, based only on your own data.</p>
      </section>
    </div>
  );
}
