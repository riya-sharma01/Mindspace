import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { startGuest } from "@/lib/actions";
import { Flash } from "@/components/flash";
import { TurnstileBox } from "@/components/turnstile";

export const metadata = { title: "Mindspace: save what you find, then actually use it" };

export default async function Hello({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect("/");
  const sp = await searchParams;
  const steps: [string, string][] = [
    ["Save in one tap", "Share a reel, video or link to Mindspace from your phone's share menu, or paste it in."],
    ["Make it easy to find", "Add a few words, a category, or your own screenshot as the cover, so you can recognise it later."],
    ["Come back to it", "Set a reminder, add a next step, and let Mindspace bring old saves back so they don't just pile up."],
  ];
  return (
    <main className="mx-auto max-w-2xl space-y-10 px-6 py-12">
      <header className="flex items-center justify-between">
        <span className="font-display text-2xl italic">mindspace</span>
        <nav className="flex gap-2"><Link href="/login" className="btn-quiet">Sign in</Link></nav>
      </header>
      <section className="space-y-4">
        <p className="font-hand text-3xl leading-none text-accent">Found something good?</p>
        <h1 className="font-display text-4xl leading-tight md:text-5xl">Save it. Find it. Actually use it.</h1>
        <p className="max-w-prose text-body text-muted">Mindspace is a private place for the reels, videos, links and ideas you save, with reminders and a nudge to come back, so they don&apos;t get lost in the pile.</p>
        <Flash error={sp.error} />
        <div className="flex flex-wrap gap-2">
          <form action={startGuest} className="space-y-2"><TurnstileBox /><button className="btn-primary" type="submit">Try as a guest</button></form>
          <Link href="/register" className="btn-quiet">Create a free account</Link>
        </div>
      </section>
      <section aria-labelledby="how" className="space-y-3">
        <h2 id="how" className="font-display text-2xl">How it works</h2>
        <ol className="space-y-3">
          {steps.map(([t, d], i) => (
            <li key={t} className="flex gap-3 rounded-2xl bg-surface p-4 shadow-raised">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent text-sm font-bold text-on-accent" aria-hidden="true">{i + 1}</span>
              <div><p className="font-medium">{t}</p><p className="text-meta text-muted">{d}</p></div>
            </li>
          ))}
        </ol>
      </section>
      <section aria-labelledby="guest" className="space-y-2 rounded-2xl border border-dashed border-line p-4">
        <h2 id="guest" className="font-display text-xl">Guest or account?</h2>
        <p className="text-meta text-muted"><strong className="text-ink">Guest:</strong> try everything with up to 25 saves. No email needed. No picture uploads. Guest data is removed after 14 days, or if you sign out. You can turn it into a full account at any time and keep everything.</p>
        <p className="text-meta text-muted"><strong className="text-ink">Account:</strong> unlimited saves, your own cover pictures and uploads, and your library on every device.</p>
        <p className="text-meta text-muted">Your saves are private to you, and you can download or delete your data at any time.</p>
      </section>
    </main>
  );
}
