"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { safePath } from "@/lib/safe-path";

const msg = (m: string) => encodeURIComponent(m);

export async function signIn(formData: FormData) {
  const supabase = await createClient();
  const captchaToken = String(formData.get("cf-turnstile-response") ?? "") || undefined;
  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get("email") ?? "").trim(),
    password: String(formData.get("password") ?? ""),
    options: { captchaToken },
  });
  if (error && /captcha/i.test(error.message)) redirect(`/login?error=${msg("Please wait for the security check to finish, then try again.")}`);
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
    options: { captchaToken: String(formData.get("cf-turnstile-response") ?? "") || undefined, emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"}/auth/callback` },
  });
  if (error) redirect(`/register?error=${msg(/captcha/i.test(error.message) ? "Please wait for the security check to finish, then try again." : error.message)}`);
  redirect(`/login?notice=${msg("Check your email to verify your account, then sign in.")}`);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
