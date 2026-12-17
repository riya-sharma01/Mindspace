"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { safePath } from "@/lib/safe-path";

const msg = (m: string) => encodeURIComponent(m);

export async function signIn(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get("email") ?? "").trim(),
    password: String(formData.get("password") ?? ""),
  });
  if (error) redirect(`/login?error=${msg("Email or password is incorrect, or the email is not verified yet.")}`);
  const next = String(formData.get("next") ?? "");
  redirect(safePath(next, "/"));
}

export async function signUp(formData: FormData) {
  const password = String(formData.get("password") ?? "");
  if (password.length < 10) redirect(`/register?error=${msg("Use a password of at least 10 characters.")}`);
  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email: String(formData.get("email") ?? "").trim(),
    password,
    options: { emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"}/auth/callback` },
  });
  if (error) redirect(`/register?error=${msg(error.message)}`);
  redirect(`/login?notice=${msg("Check your email to verify your account, then sign in.")}`);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
