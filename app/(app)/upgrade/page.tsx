import { redirect } from "next/navigation";
import { getAuth } from "@/lib/supabase/server";
import { upgradeGuest } from "@/lib/actions";
import { Flash } from "@/components/flash";

export const metadata = { title: "Create your account" };

export default async function Upgrade({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { user } = await getAuth();
  if (!user?.is_anonymous) redirect("/");
  const sp = await searchParams;
  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="font-display text-3xl">Keep your saves</h1>
      <p className="text-meta text-muted">Add an email and password to turn this guest session into a real account. Everything you saved comes with you.</p>
      <Flash ok={sp.ok} error={sp.error} />
      <form action={upgradeGuest} className="space-y-4 rounded-3xl bg-surface p-5 shadow-raised">
        <label className="block text-label">Email<input name="email" type="email" required autoComplete="email" className="field mt-1" /></label>
        <label className="block text-label">Password<input name="password" type="password" required minLength={10} autoComplete="new-password" className="field mt-1" /><span className="mt-1 block text-meta text-muted">At least 10 characters.</span></label>
        <button className="btn-primary" type="submit">Create account</button>
      </form>
    </div>
  );
}
