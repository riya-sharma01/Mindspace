import { redirect } from "next/navigation";
import { getDisplayName } from "@/lib/supabase/server";
import { saveDisplayName } from "@/lib/actions";
import { Flash } from "@/components/flash";

export const metadata = { title: "Welcome" };

export default async function Welcome({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await getDisplayName()) redirect("/");
  const sp = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6">
      <p className="font-hand text-3xl leading-none text-accent">Hello there,</p>
      <h1 className="mt-1 font-display text-4xl leading-tight">What should we call you?</h1>
      <p className="mt-2 text-meta text-muted">A first name or nickname is perfect. You can change it any time in Settings.</p>
      <div className="mt-4"><Flash error={sp.error} /></div>
      <form action={saveDisplayName} className="mt-4 space-y-4">
        <input name="name" required maxLength={40} autoFocus autoComplete="given-name" className="field text-base" placeholder="Your name" aria-label="Your name" />
        <button className="btn-primary w-full" type="submit">Continue</button>
      </form>
    </main>
  );
}
