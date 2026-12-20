import Link from "next/link";
import { signUp } from "@/app/auth/actions";
import { TurnstileBox } from "@/components/turnstile";

export const metadata = { title: "Create account" };

export default async function Register({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6">
      <h1 className="text-page">Create your Mindspace</h1>
      <p className="mt-1 text-body text-muted">Your data stays yours. You can export or delete it at any time.</p>
      {error && <p role="alert" className="mt-4 rounded-ctl border border-danger p-3 text-meta text-danger">{error}</p>}
      <form action={signUp} className="mt-6 space-y-4">
        <label className="block text-label">Email<input name="email" type="email" required autoComplete="email" className="field mt-1" /></label>
        <label className="block text-label">Password<input name="password" type="password" required minLength={10} autoComplete="new-password" className="field mt-1" />
          <span className="mt-1 block text-meta text-muted">At least 10 characters.</span></label>
        <TurnstileBox />
        <button className="btn-primary w-full" type="submit">Create account</button>
      </form>
      <p className="mt-6 text-meta text-muted">Already have an account? <Link href="/login" className="text-accent underline">Sign in</Link></p>
    </main>
  );
}
