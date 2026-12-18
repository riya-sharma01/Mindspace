import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";

type CookieToSet = { name: string; value: string; options: CookieOptions };

export async function createClient() {
  const store = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(list: CookieToSet[]) {
        try { list.forEach(({ name, value, options }) => store.set(name, value, options)); } catch { /* called from a Server Component; middleware refreshes the session */ }
      },
    },
  });
}

// One auth check per request, shared by the layout and the page (saves a network round trip each).
export const getAuth = cache(async () => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return { supabase, user };
});

// The name the person chose. Never derived from the email address.
export const getDisplayName = cache(async () => {
  const { supabase, user } = await getAuth();
  if (!user) return null;
  const { data } = await supabase.from("user_settings").select("display_name").eq("user_id", user.id).maybeSingle();
  return (((data as { display_name: string | null } | null)?.display_name) ?? "").trim() || null;
});
