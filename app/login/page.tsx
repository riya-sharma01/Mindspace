import Link from "next/link";
import { signIn } from "@/app/auth/actions";
import { startGuest } from "@/lib/actions";
import { TurnstileBox } from "@/components/turnstile";

export const metadata = { title: "Sign in" };

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string; notice?: string; next?: string }> }) {
  const { error, notice, next } = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6">
      <h1 className="text-page">Sign in to Mindspace</h1>
      {notice && <p role="status" className="mt-4 rounded-ctl border border-line bg-surface p-3 text-meta text-success">{notice}</p>}
      {error && <p role="alert" className="mt-4 rounded-ctl border border-danger p-3 text-meta text-danger">{error}</p>}
      <form action={signIn} className="mt-6 space-y-4">
        <input type="hidden" name="next" value={next ?? ""} />
        <label className="block text-label">Email<input name="email" type="email" required autoComplete="email" className="field mt-1" /></label>
        <label className="block text-label">Password<input name="password" type="password" required autoComplete="current-password" className="field mt-1" /></label>
        <TurnstileBox />
        <button className="btn-primary w-full" type="submit">Sign in</button>
      </form>
      <form action={startGuest} className="mt-4 space-y-2"><TurnstileBox /><button className="btn-quiet w-full" type="submit">Try as a guest</button></form>
      <p className="mt-6 text-meta text-muted">New here? <Link href="/register" className="text-accent underline">Create an account</Link></p>
    </main>
  );
}
