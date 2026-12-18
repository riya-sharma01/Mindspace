import { createClient } from "@/lib/supabase/server";
import { saveSettings } from "./actions";
import { saveDisplayName } from "@/lib/actions";
import { NotificationSetup } from "@/components/reminders";

export const metadata = { title: "Settings" };

export default async function Settings() {
  const supabase = await createClient();
  const { data: s, error } = await supabase.from("user_settings").select("ai_enabled, review_cadence, display_name").single();
  if (error || !s) return <p role="alert" className="text-danger">Settings could not be loaded. Check that migration 0001 has been applied.</p>;
  return (
    <div className="space-y-6">
      <h1 className="text-page">Settings</h1>
      <form action={saveDisplayName} className="max-w-xl space-y-3 rounded-panel border border-line bg-surface p-6">
        <input type="hidden" name="back" value="/settings" />
        <label className="block text-label">Your name<input name="name" defaultValue={s.display_name ?? ""} required maxLength={40} className="field mt-1" /></label>
        <button className="btn-primary" type="submit">Save name</button>
      </form>
      <form action={saveSettings} className="max-w-xl space-y-6 rounded-panel border border-line bg-surface p-6">
        <label className="flex items-start gap-3">
          <input type="checkbox" name="ai_enabled" defaultChecked={s.ai_enabled} className="mt-1 h-4 w-4 accent-[var(--accent)]" />
          <span><span className="block text-card">Allow AI features</span><span className="text-meta text-muted">When off, no resource content is sent to any AI provider.</span></span>
        </label>
        <label className="block text-label">Review reminders
          <select name="review_cadence" defaultValue={s.review_cadence} className="field mt-1"><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select>
        </label>
        <button className="btn-primary" type="submit">Save changes</button>
      </form>
      <section className="max-w-xl rounded-panel border border-line bg-surface p-6">
        <h2 className="text-card">Reminder notifications</h2>
        <div className="mt-2"><NotificationSetup /></div>
      </section>
      <section className="max-w-xl rounded-panel border border-line bg-surface p-6">
        <h2 className="text-card">Your data</h2>
        <p className="mt-1 text-meta text-muted">Download everything you have saved (records as JSON). Your data is yours.</p>
        <a href="/api/export" className="btn-quiet mt-3" download>Download my data</a>
      </section>
    </div>
  );
}
