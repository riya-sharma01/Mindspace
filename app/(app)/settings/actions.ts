"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function saveSettings(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const cadence = formData.get("review_cadence") === "monthly" ? "monthly" : "weekly";
  await supabase.from("user_settings").update({ ai_enabled: formData.get("ai_enabled") === "on", review_cadence: cadence }).eq("user_id", user.id);
  revalidatePath("/settings");
}
