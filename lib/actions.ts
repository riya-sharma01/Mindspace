"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { friendlyUrl } from "@/lib/labels";
import { safePath } from "@/lib/safe-path";
import { parseRemindAt } from "@/lib/remind";
import { COVER_COLOR_KEYS } from "@/lib/covers";
import { sniffImage } from "@/lib/image-sniff";
import { fetchPageMeta, downloadImage } from "@/lib/preview";
import { STATUS_VALUES, PROJECT_STATUS_LABEL, IDEA_LABEL, MAX_FILE_BYTES } from "@/lib/types";

type Sb = Awaited<ReturnType<typeof createClient>>;
const enc = encodeURIComponent;
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const opt = (v: string) => (v ? v : null);
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
const isId = (v: string) => /^[0-9a-f-]{36}$/i.test(v);
const safeBack = (v: string, fallback: string) => safePath(v, fallback);
const sep = (p: string) => (p.includes("?") ? "&" : "?");

async function ctx() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return { supabase, user };
}
async function log(supabase: Sb, uid: string, action: string, id?: string) {
  await supabase.from("activity_logs").insert({ owner_id: uid, action, entity_type: "resource", entity_id: id ?? null });
}
async function setTags(supabase: Sb, uid: string, rid: string, raw: string) {
  const names = [...new Set(raw.split(",").map((s) => s.trim().toLowerCase()).filter((n) => n && n.length <= 60))].slice(0, 20);
  await supabase.from("resource_tags").delete().eq("resource_id", rid);
  if (!names.length) return;
  const { data } = await supabase.from("tags").upsert(names.map((name) => ({ owner_id: uid, name })), { onConflict: "owner_id,name" }).select("id");
  const tags = (data ?? []) as { id: string }[];
  if (tags.length) await supabase.from("resource_tags").insert(tags.map((t) => ({ resource_id: rid, tag_id: t.id, owner_id: uid })));
}
function parseUrl(s: string): URL | null { try { const u = new URL(s); return ["http:", "https:"].includes(u.protocol) ? u : null; } catch { return null; } }

// ---- Capture ----
export async function captureText(formData: FormData) {
  const { supabase, user } = await ctx();
  const url = str(formData, "url"), text = str(formData, "text"), title = str(formData, "title");
  let row: Record<string, unknown>;
  if (url) {
    const u = parseUrl(url);
    if (!u) redirect(`/inbox?error=${enc("Enter a full link starting with http:// or https://.")}`);
    row = { kind: "link", title: (title || u.hostname).slice(0, 300), source_url: u.toString(), body: opt(text) };
  } else if (text) {
    row = { kind: "snippet", title: (title || text.slice(0, 60)).slice(0, 300), body: text };
  } else redirect(`/inbox?error=${enc("Add a link or some text to save.")}`);
  const { data, error } = await supabase.from("resources").insert({ ...row, owner_id: user.id, status: "inbox", reason: opt(str(formData, "reason")) }).select("id").single();
  if (error || !data) redirect(`/inbox?error=${enc("Could not save that. Try again.")}`);
  await setTags(supabase, user.id, data.id, str(formData, "tags"));
  await log(supabase, user.id, "resource.captured", data.id);
  revalidatePath("/inbox");
  redirect(`/inbox?ok=${enc("Saved to your inbox.")}`);
}

// Read the real size and type of an uploaded object from storage. The browser's numbers are never trusted.
async function signed(supabase: Sb, path: string) {
  const { data } = await supabase.storage.from("resources").createSignedUrl(path, 30);
  return data?.signedUrl ?? null;
}
async function statObject(supabase: Sb, path: string): Promise<{ size: number; type: string } | null> {
  const url = await signed(supabase, path);
  if (!url) return null;
  try {
    const r = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(5000) });
    if (!r.ok) return null;
    return { size: Number(r.headers.get("content-length") ?? 0), type: (r.headers.get("content-type") ?? "").split(";")[0] };
  } catch { return null; }
}
async function firstBytes(supabase: Sb, path: string, n = 32): Promise<Uint8Array | null> {
  const url = await signed(supabase, path);
  if (!url) return null;
  try {
    const r = await fetch(url, { headers: { Range: `bytes=0-${n - 1}` }, signal: AbortSignal.timeout(5000) });
    if (!r.ok || !r.body) return null;
    const reader = r.body.getReader();
    const out = new Uint8Array(n);
    let got = 0;
    while (got < n) { const { done, value } = await reader.read(); if (done) break; out.set(value.subarray(0, n - got), got); got += Math.min(value.length, n - got); }
    await reader.cancel().catch(() => {});
    return out.subarray(0, got);
  } catch { return null; }
}
const removeObject = (supabase: Sb, path: string) => supabase.storage.from("resources").remove([path]);

export async function createFileResource(input: { path: string; name: string; mime: string; size: number; sha256: string; reason?: string; tags?: string }):
  Promise<{ ok: boolean; error?: string; duplicateOf?: string }> {
  const { supabase, user } = await ctx();
  if (!input.path.startsWith(`${user.id}/`) || input.path.includes("..")) return { ok: false, error: "Invalid file." };
  const st = await statObject(supabase, input.path);
  if (!st || st.size <= 0 || st.size > MAX_FILE_BYTES) { await removeObject(supabase, input.path); return { ok: false, error: "That file is missing or larger than 50 MB." }; }
  if (st.type.startsWith("image/")) { // anything shown as an image must really be one
    const head = await firstBytes(supabase, input.path);
    if (!head || !sniffImage(head)) { await removeObject(supabase, input.path); return { ok: false, error: "That file is not a valid image." }; }
  }
  const { data: dup } = await supabase.from("files").select("file_name").eq("sha256", input.sha256).limit(1);
  const { data: res, error } = await supabase.from("resources")
    .insert({ owner_id: user.id, kind: "file", title: input.name.slice(0, 300), status: "inbox", reason: opt((input.reason ?? "").trim()) }).select("id").single();
  if (error || !res) return { ok: false, error: "Could not save the file record." };
  const { error: fe } = await supabase.from("files").insert({
    owner_id: user.id, resource_id: res.id, storage_path: input.path, file_name: input.name.slice(0, 255), mime_type: st.type || null, size_bytes: st.size, sha256: /^[0-9a-f]{64}$/.test(input.sha256) ? input.sha256 : null });
  if (fe) { console.error("files insert failed", fe.code, fe.message); await supabase.from("resources").delete().eq("id", res.id); await removeObject(supabase, input.path); return { ok: false, error: "Could not save the file record." }; }
  await setTags(supabase, user.id, res.id, input.tags ?? "");
  await log(supabase, user.id, "resource.captured", res.id);
  revalidatePath("/inbox");
  const d = (dup ?? []) as { file_name: string }[];
  return { ok: true, duplicateOf: d[0]?.file_name };
}

// ---- Resources ----
export async function updateResource(formData: FormData) {
  const { supabase, user } = await ctx();
  const id = str(formData, "id");
  if (!isId(id)) redirect("/library");
  const status = str(formData, "status"), priority = str(formData, "priority"), idea = str(formData, "idea_status"), review = str(formData, "review_date");
  const patch: Record<string, unknown> = {
    title: str(formData, "title").slice(0, 300) || "Untitled",
    description: opt(str(formData, "description")), reason: opt(str(formData, "reason")),
    next_action: opt(str(formData, "next_action").slice(0, 300)), takeaway: opt(str(formData, "takeaway").slice(0, 1000)),
    review_date: isDate(review) ? review : null,
  };
  const remindRaw = str(formData, "remind_at");
  if (remindRaw) {
    const r = parseRemindAt(remindRaw);
    if (!r) redirect(`/library/${id}?error=${enc("Choose a reminder time from now up to a year ahead.")}`);
    patch.remind_at = r; patch.reminded_at = null; patch.reminder_attempts = 0; patch.reminder_claimed_at = null;
  } else if (str(formData, "clear_remind") === "1") { patch.remind_at = null; patch.reminded_at = null; }
  if (STATUS_VALUES.includes(status)) patch.status = status;
  if (["low", "normal", "high"].includes(priority)) patch.priority = priority;
  if (idea in IDEA_LABEL) patch.idea_status = idea;
  if (formData.has("body")) patch.body = opt(String(formData.get("body") ?? ""));
  const { error } = await supabase.from("resources").update(patch).eq("id", id).neq("status", "deleted");
  if (error) redirect(`/library/${id}?error=${enc("Could not save changes.")}`);
  await setTags(supabase, user.id, id, str(formData, "tags"));
  await log(supabase, user.id, "resource.updated", id);
  revalidatePath("/library"); revalidatePath("/inbox"); revalidatePath("/notes");
  redirect(`/library/${id}?ok=${enc("Changes saved.")}`);
}

export async function setStatus(formData: FormData) {
  const { supabase } = await ctx();
  const id = str(formData, "id"), status = str(formData, "status");
  const back = safeBack(str(formData, "back"), "/inbox");
  if (isId(id) && STATUS_VALUES.includes(status)) {
    const { error } = await supabase.from("resources").update({ status }).eq("id", id).neq("status", "deleted");
    if (error) { console.error("setStatus failed", error.message); redirect(`${back}${back.includes("?") ? "&" : "?"}error=${enc("Could not update that. Try again.")}`); }
  }
  revalidatePath("/inbox"); revalidatePath("/library");
  redirect(back);
}

export async function trashResource(formData: FormData) {
  const { supabase, user } = await ctx();
  const id = str(formData, "id");
  if (!isId(id)) redirect("/library");
  const { data } = await supabase.from("resources").select("status").eq("id", id).neq("status", "deleted").maybeSingle();
  if (data) {
    const { error } = await supabase.from("resources").update({ previous_status: (data as { status: string }).status, status: "deleted", deleted_at: new Date().toISOString() }).eq("id", id);
    if (error) { console.error("trash failed", error.message); redirect(`/library/${id}?error=${enc("Could not move that to the trash. Try again.")}`); }
    await log(supabase, user.id, "resource.trashed", id);
  }
  revalidatePath("/inbox"); revalidatePath("/library"); revalidatePath("/trash"); revalidatePath("/notes");
  redirect(`/trash?ok=${enc("Moved to trash. You can restore it here.")}`);
}

export async function restoreResource(formData: FormData) {
  const { supabase, user } = await ctx();
  const id = str(formData, "id");
  if (isId(id)) {
    const { data } = await supabase.from("resources").select("previous_status").eq("id", id).eq("status", "deleted").maybeSingle();
    if (data) {
      const prev = (data as { previous_status: string | null }).previous_status;
      const { error } = await supabase.from("resources").update({ status: prev && STATUS_VALUES.includes(prev) ? prev : "active", deleted_at: null }).eq("id", id);
      if (error) { console.error("restore failed", error.message); redirect(`/trash?error=${enc("Could not restore that. Try again.")}`); }
      await log(supabase, user.id, "resource.restored", id);
    }
  }
  revalidatePath("/trash"); revalidatePath("/library"); revalidatePath("/inbox");
  redirect(`/trash?ok=${enc("Restored.")}`);
}

// Permanent deletion works only on items already in the trash, and the UI asks for confirmation first.
export async function deleteForever(formData: FormData) {
  const { supabase, user } = await ctx();
  const id = str(formData, "id");
  if (isId(id)) {
    const { data: r } = await supabase.from("resources").select("id").eq("id", id).eq("status", "deleted").maybeSingle();
    if (r) {
      const { data: f } = await supabase.from("files").select("storage_path").eq("resource_id", id);
      const paths = ((f ?? []) as { storage_path: string }[]).map((x) => x.storage_path);
      if (paths.length) {
        const rm = await supabase.storage.from("resources").remove(paths);
        if (rm.error) { console.error("storage delete failed", rm.error.message); redirect(`/trash?error=${enc("Could not delete the stored file. Nothing was removed; try again.")}`); }
      }
      const { error } = await supabase.from("resources").delete().eq("id", id).eq("status", "deleted");
      if (error) { console.error("delete failed", error.message); redirect(`/trash?error=${enc("Could not delete that. Try again.")}`); }
      await log(supabase, user.id, "resource.deleted_permanently");
    }
  }
  revalidatePath("/trash");
  redirect(`/trash?ok=${enc("Deleted permanently.")}`);
}

// ---- Notes & ideas ----
export async function createNote(formData: FormData) {
  const { supabase, user } = await ctx();
  const kind = str(formData, "kind") === "idea" ? "idea" : "note";
  const { data, error } = await supabase.from("resources").insert({
    owner_id: user.id, kind, title: str(formData, "title").slice(0, 300) || (kind === "idea" ? "Untitled idea" : "Untitled note"),
    status: "active", idea_status: kind === "idea" ? "raw" : null }).select("id").single();
  if (error || !data) redirect(`/notes?error=${enc("Could not create that.")}`);
  await log(supabase, user.id, "resource.created", data.id);
  redirect(`/library/${data.id}`);
}

// ---- Projects ----
export async function createProject(formData: FormData) {
  const { supabase, user } = await ctx();
  const title = str(formData, "title");
  if (!title) redirect(`/projects?error=${enc("Give the project a title.")}`);
  const { data, error } = await supabase.from("projects").insert({ owner_id: user.id, title: title.slice(0, 200), description: opt(str(formData, "description")) }).select("id").single();
  if (error || !data) redirect(`/projects?error=${enc("Could not create the project.")}`);
  redirect(`/projects/${data.id}`);
}

export async function updateProject(formData: FormData) {
  const { supabase } = await ctx();
  const id = str(formData, "id"), status = str(formData, "status"), target = str(formData, "target_date");
  if (!isId(id)) redirect("/projects");
  await supabase.from("projects").update({
    title: str(formData, "title").slice(0, 200) || "Untitled project", description: opt(str(formData, "description")), objectives: opt(str(formData, "objectives")),
    status: status in PROJECT_STATUS_LABEL ? status : "planning", target_date: isDate(target) ? target : null }).eq("id", id);
  revalidatePath("/projects");
  redirect(`/projects/${id}?ok=${enc("Project saved.")}`);
}

export async function linkResource(formData: FormData) {
  const { supabase, user } = await ctx();
  const pid = str(formData, "project_id"), rid = str(formData, "resource_id"), back = safeBack(str(formData, "back"), "/projects");
  if (isId(pid) && isId(rid)) await supabase.from("project_resources").upsert({ project_id: pid, resource_id: rid, owner_id: user.id }, { onConflict: "project_id,resource_id", ignoreDuplicates: true });
  revalidatePath(back);
  redirect(`${back}${sep(back)}ok=${enc("Added to project.")}`);
}

export async function unlinkResource(formData: FormData) {
  const { supabase } = await ctx();
  const pid = str(formData, "project_id"), rid = str(formData, "resource_id"), back = safeBack(str(formData, "back"), "/projects");
  if (isId(pid) && isId(rid)) await supabase.from("project_resources").delete().eq("project_id", pid).eq("resource_id", rid);
  revalidatePath(back);
  redirect(`${back}${sep(back)}ok=${enc("Removed from project. The resource itself is untouched.")}`);
}

// ---- Quick save and reminders ----
// Official "oEmbed" preview feeds (fixed addresses), then the page's own preview tags as a fallback.
function oembedUrl(u: URL): { url: string; youtube: boolean } | null {
  const h = u.hostname.replace(/^(www\.|m\.)/, ""), e = encodeURIComponent(u.toString());
  if (h === "youtube.com" || h === "youtu.be") return { url: `https://www.youtube.com/oembed?format=json&url=${e}`, youtube: true };
  if (h === "open.spotify.com") return { url: `https://open.spotify.com/oembed?url=${e}`, youtube: false };
  if (h.endsWith("tiktok.com")) return { url: `https://www.tiktok.com/oembed?url=${e}`, youtube: false };
  if (h === "vimeo.com") return { url: `https://vimeo.com/api/oembed.json?url=${e}`, youtube: false };
  if (h === "soundcloud.com") return { url: `https://soundcloud.com/oembed?format=json&url=${e}`, youtube: false };
  return null;
}
async function fetchMeta(u: URL): Promise<{ title?: string; thumb?: string; why?: string }> {
  const o = oembedUrl(u);
  let why = "";
  if (o) {
    try {
      const r = await fetch(o.url, { signal: AbortSignal.timeout(3500) });
      if (r.ok) {
        const j = (await r.json()) as { title?: string; thumbnail_url?: string };
        const m = { title: j.title?.trim() || undefined, thumb: o.youtube ? undefined : j.thumbnail_url };
        if (m.title || m.thumb || o.youtube) return m;
      } else why = `the preview feed said ${r.status}`;
    } catch { why = "the preview feed did not answer"; }
    if (o.youtube) return { why };
  }
  const p = await fetchPageMeta(u);
  return { title: p.title, thumb: p.thumb, why: p.title || p.thumb ? undefined : (p.why ?? why) };
}
// Keep the preview picture in the user's own storage (provider links can expire).
async function saveThumb(supabase: Sb, uid: string, resourceId: string, thumbUrl: string): Promise<boolean> {
  try {
    const img = await downloadImage(new URL(thumbUrl));
    if (!img) return false;
    const ext = img.type.includes("png") ? "png" : img.type.includes("webp") ? "webp" : "jpg";
    const path = `${uid}/${crypto.randomUUID()}-cover.${ext}`;
    const up = await supabase.storage.from("resources").upload(path, img.bytes, { contentType: img.type });
    if (up.error) return false;
    const { error } = await supabase.from("files").insert({ owner_id: uid, resource_id: resourceId, storage_path: path, file_name: `cover.${ext}`, mime_type: img.type, size_bytes: img.bytes.length });
    if (error) { await supabase.storage.from("resources").remove([path]); return false; }
    return true;
  } catch { return false; }
}

async function saveCore(supabase: Sb, uid: string, input: { url: string; note: string; tags: string[]; remind_at: string }):
  Promise<{ ok: boolean; id?: string; retry?: boolean; error?: string; remind?: boolean; dupe?: boolean }> {
  const u = parseUrl(input.url.match(/https?:\/\/\S+/)?.[0] ?? input.url);
  if (!u) return { ok: false, retry: false, error: "Paste a full link starting with http:// or https://." };
  if (u.toString().length > 2048) return { ok: false, retry: false, error: "That link is too long to save." };
  const remind = parseRemindAt(input.remind_at);
  const note = input.note.trim().slice(0, 2000);
  const meta = await fetchMeta(u);
  const title = (meta?.title ?? (note ? note.slice(0, 80) : friendlyUrl(u))).slice(0, 300);
  // One database transaction writes the resource AND its tags; saving the same link twice within 10 minutes returns the same row.
  const { data, error } = await supabase.rpc("save_link", { p_url: u.toString(), p_title: title, p_note: note, p_tags: input.tags.flatMap((t) => t.split(",")), p_remind: remind });
  const row = ((data ?? []) as { id: string; replayed: boolean; previously_saved: boolean }[])[0];
  if (error?.message?.includes("guest_limit")) return { ok: false, retry: false, error: "You've reached the guest limit of 25 saves. Create a free account to keep saving." };
  if (error || !row) {
    console.error("save_link failed", error?.code, error?.message);
    return { ok: false, retry: error?.code !== "22023", error: "Could not save that. Try again." };
  }
  if (!row.replayed) {
    if (meta?.thumb) await saveThumb(supabase, uid, row.id, meta.thumb);
    await log(supabase, uid, "resource.quick_saved", row.id);
  }
  return { ok: true, id: row.id, remind: !!remind, dupe: row.previously_saved };
}

export async function quickSave(formData: FormData) {
  const { supabase, user } = await ctx();
  const r = await saveCore(supabase, user.id, { url: str(formData, "url"), note: str(formData, "note"),
    tags: [...formData.getAll("tags").map(String), str(formData, "more_tags")], remind_at: str(formData, "remind_at") });
  if (!r.ok) redirect(`/share?error=${enc(r.error ?? "Could not save that. Try again.")}`);
  revalidatePath("/"); revalidatePath("/library");
  redirect(`/?ok=${enc((r.remind ? "Saved. We'll remind you." : "Saved.") + (r.dupe ? " You saved this link before; both copies are kept." : ""))}`);
}

// Used when saves made offline are synced from the phone.
export async function saveQueued(input: { url: string; note: string; tags: string[]; remind_at: string }): Promise<{ ok: boolean; retry?: boolean }> {
  const { supabase, user } = await ctx();
  const r = await saveCore(supabase, user.id, { ...input, tags: input.tags.slice(0, 20) });
  if (r.ok) { revalidatePath("/"); revalidatePath("/library"); }
  return { ok: r.ok, retry: r.retry };
}

export async function finishReminder(formData: FormData) {
  const { supabase } = await ctx();
  const id = str(formData, "id");
  if (isId(id)) await supabase.from("resources").update({ remind_at: null, reminded_at: null }).eq("id", id);
  revalidatePath("/");
}

export async function snoozeReminder(formData: FormData) {
  const { supabase } = await ctx();
  const id = str(formData, "id");
  if (isId(id)) await supabase.from("resources").update({ remind_at: new Date(Date.now() + 3_600_000).toISOString(), reminded_at: null }).eq("id", id);
  revalidatePath("/");
}

export async function getDueReminders(): Promise<{ id: string; title: string }[]> {
  const { supabase } = await ctx();
  const { data } = await supabase.from("resources").select("id,title").not("remind_at", "is", null).lte("remind_at", new Date().toISOString()).is("reminded_at", null).neq("status", "deleted").limit(20);
  return (data ?? []) as { id: string; title: string }[];
}

export async function ackReminders(ids: string[]) {
  const { supabase } = await ctx();
  const clean = ids.filter(isId);
  if (clean.length) await supabase.from("resources").update({ reminded_at: new Date().toISOString() }).in("id", clean);
}

export async function savePushSubscription(input: { endpoint: string; p256dh: string; auth: string }) {
  const { supabase, user } = await ctx();
  if (!input.endpoint.startsWith("https://")) return;
  await supabase.from("push_subscriptions").upsert({ owner_id: user.id, endpoint: input.endpoint, p256dh: input.p256dh, auth: input.auth }, { onConflict: "endpoint" });
}

// ---- Review ----
export async function markStillUseful(formData: FormData) {
  const { supabase } = await ctx();
  const id = str(formData, "id");
  if (isId(id)) await supabase.from("resources").update({ last_accessed_at: new Date().toISOString(), status: "useful" }).eq("id", id).neq("status", "deleted");
  revalidatePath("/review"); revalidatePath("/");
  redirect("/review");
}

export async function notNow(formData: FormData) {
  const { supabase } = await ctx();
  const id = str(formData, "id");
  if (isId(id)) await supabase.from("resources").update({ dismissed_until: new Date(Date.now() + 30 * 86_400_000).toISOString() }).eq("id", id);
  revalidatePath("/review"); revalidatePath("/");
  redirect("/review");
}

// ---- Connections ----
export async function connectResources(formData: FormData) {
  const { supabase, user } = await ctx();
  const from = str(formData, "from_id"), to = str(formData, "to_id");
  if (isId(from) && isId(to) && from !== to) {
    await supabase.from("resource_relationships").upsert({ owner_id: user.id, from_id: from, to_id: to }, { onConflict: "from_id,to_id", ignoreDuplicates: true });
  }
  revalidatePath(`/library/${from}`);
  redirect(`/library/${from}?ok=${enc("Connected.")}`);
}

export async function disconnectResources(formData: FormData) {
  const { supabase } = await ctx();
  const id = str(formData, "id"), back = str(formData, "back");
  if (isId(id)) await supabase.from("resource_relationships").delete().eq("id", id);
  redirect(`/library/${isId(back) ? back : ""}?ok=${enc("Connection removed. Both items are untouched.")}`);
}

// ---- Cover picture for a link ----
export async function attachCover(input: { resourceId: string; path: string; name: string; mime: string; size: number }): Promise<{ ok: boolean }> {
  const { supabase, user } = await ctx();
  if (!isId(input.resourceId) || !input.path.startsWith(`${user.id}/`) || input.path.includes("..")) return { ok: false };
  const st = await statObject(supabase, input.path);
  const head = st ? await firstBytes(supabase, input.path) : null;
  const realType = head ? sniffImage(head) : null;
  if (!st || st.size <= 0 || st.size > 10 * 1024 * 1024 || !realType) { await removeObject(supabase, input.path); return { ok: false }; }
  const { data: res } = await supabase.from("resources").select("id").eq("id", input.resourceId).neq("status", "deleted").maybeSingle();
  if (!res) return { ok: false };
  const { data: old } = await supabase.from("files").select("id,storage_path").eq("resource_id", input.resourceId).like("mime_type", "image/%");
  const olds = (old ?? []) as { id: string; storage_path: string }[];
  const { error } = await supabase.from("files").insert({ owner_id: user.id, resource_id: input.resourceId, storage_path: input.path, file_name: input.name.slice(0, 255), mime_type: realType, size_bytes: st.size });
  if (error) { console.error("cover insert failed", error.message); await removeObject(supabase, input.path); return { ok: false }; }
  if (olds.length) {
    await supabase.storage.from("resources").remove(olds.map((o) => o.storage_path));
    await supabase.from("files").delete().in("id", olds.map((o) => o.id));
  }
  revalidatePath("/"); revalidatePath("/library"); revalidatePath(`/library/${input.resourceId}`);
  return { ok: true };
}

// Re-reads the preview for a saved link and says plainly why when none is available.
export async function refreshPreview(formData: FormData) {
  const { supabase } = await ctx();
  const id = str(formData, "id");
  if (!isId(id)) redirect("/library");
  const { data } = await supabase.from("resources").select("title,source_url,owner_id").eq("id", id).neq("status", "deleted").maybeSingle();
  const row = data as { title: string; source_url: string | null; owner_id: string } | null;
  const u = row?.source_url ? parseUrl(row.source_url) : null;
  if (!row || !u) redirect(`/library/${id}?error=${enc("This item has no web link to read a preview from.")}`);
  const meta = await fetchMeta(u);
  if (!meta.title && !meta.thumb) redirect(`/library/${id}?error=${enc(`No preview available (${meta.why ?? "unknown reason"}). Add a cover picture instead.`)}`);
  if (meta.title && [friendlyUrl(u), u.hostname, u.hostname.replace(/^www\./, "")].includes(row.title)) await supabase.from("resources").update({ title: meta.title.slice(0, 300) }).eq("id", id);
  let gotPicture = false;
  if (meta.thumb) {
    const { data: old } = await supabase.from("files").select("id,storage_path").eq("resource_id", id).like("mime_type", "image/%");
    gotPicture = await saveThumb(supabase, row.owner_id, id, meta.thumb);
    const olds = (old ?? []) as { id: string; storage_path: string }[];
    if (gotPicture && olds.length) { await supabase.storage.from("resources").remove(olds.map((o) => o.storage_path)); await supabase.from("files").delete().in("id", olds.map((o) => o.id)); }
  }
  revalidatePath("/"); revalidatePath("/library"); revalidatePath(`/library/${id}`);
  redirect(`/library/${id}?ok=${enc(gotPicture ? "Preview updated." : meta.thumb ? "Found a title, but the picture could not be downloaded." : "Title updated. This site shared no picture.")}`);
}

// ---- Save first, add details later ----
// Used by the Android share sheet: the link is saved immediately, with no form. (No revalidatePath: this runs while a page renders.)
export async function saveShared(input: { url: string }): Promise<{ ok: true; id: string; dupe: boolean } | { ok: false; error: string }> {
  const { supabase, user } = await ctx();
  const r = await saveCore(supabase, user.id, { url: input.url, note: "", tags: [], remind_at: "" });
  return r.ok && r.id ? { ok: true, id: r.id, dupe: !!r.dupe } : { ok: false, error: r.error ?? "Could not save that. Try again." };
}

export async function addDetails(formData: FormData) {
  const { supabase, user } = await ctx();
  const id = str(formData, "id");
  if (!isId(id)) redirect("/");
  const { data } = await supabase.from("resources").select("title,source_url").eq("id", id).neq("status", "deleted").maybeSingle();
  const row = data as { title: string; source_url: string | null } | null;
  if (!row) redirect("/");
  const note = str(formData, "note");
  const remind = parseRemindAt(str(formData, "remind_at"));
  const patch: Record<string, unknown> = {};
  if (note) {
    patch.description = note.slice(0, 500);
    const u = row.source_url ? parseUrl(row.source_url) : null;
    if (u && [friendlyUrl(u), u.hostname, u.hostname.replace(/^www\./, "")].includes(row.title)) patch.title = note.slice(0, 80);
  }
  if (remind) { patch.remind_at = remind; patch.reminded_at = null; }
  if (Object.keys(patch).length) await supabase.from("resources").update(patch).eq("id", id);
  const tags = [...formData.getAll("tags").map(String), str(formData, "more_tags")].join(",");
  if (tags.replace(/,/g, "").trim()) await setTags(supabase, user.id, id, tags);
  revalidatePath("/"); revalidatePath("/library");
  redirect(`/?ok=${enc(remind ? "Saved. We'll remind you." : "Saved.")}`);
}

// ---- Done, and the swipe deck ----
export async function toggleDone(formData: FormData) {
  const { supabase } = await ctx();
  const id = str(formData, "id"), back = safeBack(str(formData, "back"), "/");
  if (isId(id)) {
    const { data } = await supabase.from("resources").select("done_at").eq("id", id).maybeSingle();
    await supabase.from("resources").update({ done_at: (data as { done_at: string | null } | null)?.done_at ? null : new Date().toISOString() }).eq("id", id);
  }
  revalidatePath("/"); revalidatePath("/library"); revalidatePath("/boards");
  redirect(back);
}

export async function rediscoverAct(id: string, kind: "keep" | "archive" | "today" | "done") {
  const { supabase } = await ctx();
  if (!isId(id)) return;
  const now = new Date().toISOString();
  if (kind === "keep") await supabase.from("resources").update({ last_accessed_at: now, status: "useful" }).eq("id", id).neq("status", "deleted");
  if (kind === "archive") await supabase.from("resources").update({ status: "archived" }).eq("id", id).neq("status", "deleted");
  if (kind === "today") await supabase.from("resources").update({ remind_at: new Date(Date.now() + 3 * 3_600_000).toISOString(), reminded_at: null, last_accessed_at: now }).eq("id", id).neq("status", "deleted");
  if (kind === "done") await supabase.from("resources").update({ done_at: now, last_accessed_at: now }).eq("id", id).neq("status", "deleted");
  revalidatePath("/"); revalidatePath("/boards");
}

export async function saveSharedForm(formData: FormData) {
  const r = await saveShared({ url: str(formData, "url") });
  if (!r.ok) redirect(`/share?error=${enc(r.error)}`);
  redirect(`/added/${r.id}${r.dupe ? "?dupe=1" : ""}`);
}

// Buttons on the "worth revisiting" card on Today.
export async function revisitHome(formData: FormData) {
  const { supabase } = await ctx();
  const id = str(formData, "id"), kind = str(formData, "kind");
  if (isId(id)) {
    const patch = kind === "useful" ? { status: "useful", last_accessed_at: new Date().toISOString() }
      : kind === "archive" ? { status: "archived" }
      : kind === "later" ? { dismissed_until: new Date(Date.now() + 7 * 86_400_000).toISOString() } : null;
    if (patch) {
      const { error } = await supabase.from("resources").update(patch).eq("id", id).neq("status", "deleted");
      if (error) console.error("revisitHome failed", error.message);
    }
  }
  revalidatePath("/");
  redirect("/");
}

// ---- Personal covers ----
export async function removeCover(formData: FormData) {
  const { supabase } = await ctx();
  const id = str(formData, "id");
  if (!isId(id)) redirect("/library");
  const { data } = await supabase.from("files").select("id,storage_path").eq("resource_id", id).like("mime_type", "image/%");
  const files = (data ?? []) as { id: string; storage_path: string }[];
  if (files.length) {
    const rm = await supabase.storage.from("resources").remove(files.map((f) => f.storage_path));
    if (rm.error) { console.error("cover storage delete failed", rm.error.message); redirect(`/library/${id}?error=${enc("Could not remove the cover. Try again.")}`); }
    await supabase.from("files").delete().in("id", files.map((f) => f.id));
  }
  revalidatePath("/"); revalidatePath("/library"); revalidatePath(`/library/${id}`);
  redirect(`/library/${id}?ok=${enc("Cover removed.")}`);
}

export async function setCoverColor(formData: FormData) {
  const { supabase } = await ctx();
  const id = str(formData, "id"), color = str(formData, "color");
  if (!isId(id) || (color && !COVER_COLOR_KEYS.includes(color))) redirect("/library");
  const { error } = await supabase.from("resources").update({ cover_color: color || null }).eq("id", id).neq("status", "deleted");
  if (error) { console.error("cover colour failed", error.message); redirect(`/library/${id}?error=${enc("Could not change the colour. Try again.")}`); }
  revalidatePath("/"); revalidatePath("/library"); revalidatePath(`/library/${id}`);
  redirect(`/library/${id}`);
}

// ---- Name ----
export async function saveDisplayName(formData: FormData) {
  const { supabase, user } = await ctx();
  const back = safePath(str(formData, "back"), "/");
  const name = str(formData, "name").replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim().slice(0, 40);
  const fail = (m: string) => redirect(`${back === "/" ? "/welcome" : back}?error=${enc(m)}`);
  if (!name) fail("Please enter a name.");
  const { error } = await supabase.from("user_settings").upsert({ user_id: user.id, display_name: name }, { onConflict: "user_id" });
  if (error) { console.error("saveDisplayName failed", error.message); fail("Could not save your name. Try again."); }
  revalidatePath("/", "layout");
  redirect(back);
}

// ---- Guest accounts ----
export async function startGuest() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInAnonymously();
  if (error) {
    console.error("guest sign-in failed", error.status, error.code, error.message);
    // Say what Supabase said (these messages describe settings, never user data) so the cause is easy to find.
    const why = `${error.message}${error.code ? ` (${error.code})` : ""}`.slice(0, 160);
    redirect(`/hello?error=${enc(`Guest mode is not available right now: ${why}. You can create a free account instead.`)}`);
  }
  const { data: { user } } = await supabase.auth.getUser();
  if (user) await supabase.from("user_settings").upsert({ user_id: user.id, display_name: "Guest" }, { onConflict: "user_id" });
  redirect("/");
}

// Turns the guest account into a real one in place, so every save is kept.
export async function upgradeGuest(formData: FormData) {
  const { supabase, user } = await ctx();
  if (!user.is_anonymous) redirect("/");
  const email = str(formData, "email").toLowerCase(), password = String(formData.get("password") ?? "");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) redirect(`/upgrade?error=${enc("Enter a valid email address.")}`);
  if (password.length < 10) redirect(`/upgrade?error=${enc("Use a password of at least 10 characters.")}`);
  const { error } = await supabase.auth.updateUser({ email, password }, { emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"}/auth/callback` });
  if (error) redirect(`/upgrade?error=${enc(error.message)}`);
  await supabase.from("user_settings").update({ display_name: null }).eq("user_id", user.id); // asks for a real name next
  redirect(`/upgrade?ok=${enc("Almost done. Open the email we sent and confirm it. Your saves are kept.")}`);
}
