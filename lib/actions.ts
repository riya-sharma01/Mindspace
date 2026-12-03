"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { friendlyUrl } from "@/lib/labels";
import { STATUS_VALUES, PROJECT_STATUS_LABEL, IDEA_LABEL, MAX_FILE_BYTES } from "@/lib/types";

type Sb = Awaited<ReturnType<typeof createClient>>;
const enc = encodeURIComponent;
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const opt = (v: string) => (v ? v : null);
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
const isId = (v: string) => /^[0-9a-f-]{36}$/i.test(v);
const safeBack = (v: string, fallback: string) => (v.startsWith("/") && !v.startsWith("//") ? v : fallback);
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

export async function createFileResource(input: { path: string; name: string; mime: string; size: number; sha256: string; reason?: string; tags?: string }):
  Promise<{ ok: boolean; error?: string; duplicateOf?: string }> {
  const { supabase, user } = await ctx();
  if (!input.path.startsWith(`${user.id}/`) || input.size <= 0 || input.size > MAX_FILE_BYTES) return { ok: false, error: "Invalid file." };
  const { data: dup } = await supabase.from("files").select("file_name").eq("sha256", input.sha256).limit(1);
  const { data: res, error } = await supabase.from("resources")
    .insert({ owner_id: user.id, kind: "file", title: input.name.slice(0, 300), status: "inbox", reason: opt((input.reason ?? "").trim()) }).select("id").single();
  if (error || !res) return { ok: false, error: "Could not save the file record." };
  const { error: fe } = await supabase.from("files").insert({
    owner_id: user.id, resource_id: res.id, storage_path: input.path, file_name: input.name, mime_type: input.mime, size_bytes: input.size, sha256: input.sha256 });
  if (fe) { await supabase.from("resources").delete().eq("id", res.id); return { ok: false, error: "Could not save the file record." }; }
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
    review_date: isDate(review) ? review : null,
  };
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
  if (isId(id) && STATUS_VALUES.includes(status)) await supabase.from("resources").update({ status }).eq("id", id).neq("status", "deleted");
  revalidatePath("/inbox"); revalidatePath("/library");
  redirect(safeBack(str(formData, "back"), "/inbox"));
}

export async function trashResource(formData: FormData) {
  const { supabase, user } = await ctx();
  const id = str(formData, "id");
  if (!isId(id)) redirect("/library");
  const { data } = await supabase.from("resources").select("status").eq("id", id).neq("status", "deleted").maybeSingle();
  if (data) {
    await supabase.from("resources").update({ previous_status: (data as { status: string }).status, status: "deleted", deleted_at: new Date().toISOString() }).eq("id", id);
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
      await supabase.from("resources").update({ status: prev && STATUS_VALUES.includes(prev) ? prev : "active", deleted_at: null }).eq("id", id);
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
      if (paths.length) await supabase.storage.from("resources").remove(paths);
      await supabase.from("resources").delete().eq("id", id).eq("status", "deleted");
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
// Official "oEmbed" preview feeds, one fixed address per site (the server never fetches arbitrary user URLs here).
function oembedUrl(u: URL): { url: string; youtube: boolean } | null {
  const h = u.hostname.replace(/^(www\.|m\.)/, ""), e = encodeURIComponent(u.toString());
  if (h === "youtube.com" || h === "youtu.be") return { url: `https://www.youtube.com/oembed?format=json&url=${e}`, youtube: true };
  if (h === "open.spotify.com") return { url: `https://open.spotify.com/oembed?url=${e}`, youtube: false };
  if (h.endsWith("tiktok.com")) return { url: `https://www.tiktok.com/oembed?url=${e}`, youtube: false };
  if (h === "vimeo.com") return { url: `https://vimeo.com/api/oembed.json?url=${e}`, youtube: false };
  if (h === "soundcloud.com") return { url: `https://soundcloud.com/oembed?format=json&url=${e}`, youtube: false };
  return null;
}
async function fetchMeta(u: URL): Promise<{ title?: string; thumb?: string } | null> {
  const o = oembedUrl(u);
  if (!o) return null;
  try {
    const r = await fetch(o.url, { signal: AbortSignal.timeout(3500) });
    if (!r.ok) return null;
    const j = (await r.json()) as { title?: string; thumbnail_url?: string };
    return { title: j.title?.trim() || undefined, thumb: o.youtube ? undefined : j.thumbnail_url }; // YouTube thumbnails are derived from the id
  } catch { return null; }
}
// Download the preview picture once and keep it in the user's own storage (provider links can expire).
async function saveThumb(supabase: Sb, uid: string, resourceId: string, thumbUrl: string) {
  try {
    const t = new URL(thumbUrl);
    if (t.protocol !== "https:" || t.hostname === "localhost" || t.hostname.includes(":") || /^(\d+\.){3}\d+$/.test(t.hostname)) return;
    const r = await fetch(t, { signal: AbortSignal.timeout(4000) });
    const type = (r.headers.get("content-type") ?? "").split(";")[0];
    if (!r.ok || !type.startsWith("image/")) return;
    const buf = await r.arrayBuffer();
    if (buf.byteLength === 0 || buf.byteLength > 3_000_000) return;
    const ext = type.includes("png") ? "png" : type.includes("webp") ? "webp" : "jpg";
    const path = `${uid}/${crypto.randomUUID()}-cover.${ext}`;
    const up = await supabase.storage.from("resources").upload(path, buf, { contentType: type });
    if (up.error) return;
    await supabase.from("files").insert({ owner_id: uid, resource_id: resourceId, storage_path: path, file_name: `cover.${ext}`, mime_type: type, size_bytes: buf.byteLength });
  } catch { /* no preview picture; the coloured card is used */ }
}

async function saveCore(supabase: Sb, uid: string, input: { url: string; note: string; tags: string[]; remind_at: string }):
  Promise<{ ok: boolean; retry?: boolean; error?: string; remind?: boolean; dupe?: boolean }> {
  const u = parseUrl(input.url.match(/https?:\/\/\S+/)?.[0] ?? input.url);
  if (!u) return { ok: false, retry: false, error: "Paste a full link starting with http:// or https://." };
  const { data: dupe } = await supabase.from("resources").select("id").eq("source_url", u.toString()).neq("status", "deleted").limit(1);
  const when = new Date(input.remind_at);
  const ms = when.getTime() - Date.now();
  const remind = !Number.isNaN(ms) && ms > -60_000 && ms < 366 * 86_400_000 ? when.toISOString() : null;
  const meta = await fetchMeta(u);
  const title = (meta?.title ?? (input.note ? input.note.slice(0, 80) : friendlyUrl(u))).slice(0, 300);
  const { data, error } = await supabase.from("resources").insert({
    owner_id: uid, kind: "link", title, source_url: u.toString(), description: opt(input.note), status: "active", remind_at: remind }).select("id").single();
  if (error || !data) return { ok: false, retry: true, error: "Could not save that. Try again." };
  await setTags(supabase, uid, data.id, input.tags.join(","));
  if (meta?.thumb) await saveThumb(supabase, uid, data.id, meta.thumb);
  await log(supabase, uid, "resource.quick_saved", data.id);
  return { ok: true, remind: !!remind, dupe: !!(dupe && dupe.length) };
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
  if (!isId(input.resourceId) || !input.path.startsWith(`${user.id}/`) || !input.mime.startsWith("image/") || input.size <= 0 || input.size > 10 * 1024 * 1024) return { ok: false };
  const { data: res } = await supabase.from("resources").select("id").eq("id", input.resourceId).neq("status", "deleted").maybeSingle();
  if (!res) return { ok: false };
  const { data: old } = await supabase.from("files").select("id,storage_path").eq("resource_id", input.resourceId).like("mime_type", "image/%");
  const olds = (old ?? []) as { id: string; storage_path: string }[];
  const { error } = await supabase.from("files").insert({ owner_id: user.id, resource_id: input.resourceId, storage_path: input.path, file_name: input.name, mime_type: input.mime, size_bytes: input.size });
  if (error) return { ok: false };
  if (olds.length) {
    await supabase.storage.from("resources").remove(olds.map((o) => o.storage_path));
    await supabase.from("files").delete().in("id", olds.map((o) => o.id));
  }
  revalidatePath("/"); revalidatePath("/library"); revalidatePath(`/library/${input.resourceId}`);
  return { ok: true };
}
