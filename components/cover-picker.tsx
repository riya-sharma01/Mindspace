"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { attachCover, removeCover } from "@/lib/actions";

type Focus = "top" | "center" | "bottom";

// Crops to 4:5 (so every cover has the same shape), shrinks the picture, and lets you choose which part to keep.
async function makeCover(file: File, focus: Focus): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const ratio = 4 / 5;
  let sw = bmp.width, sh = bmp.height;
  if (sw / sh > ratio) sw = Math.round(sh * ratio); else sh = Math.round(sw / ratio);
  const sx = Math.round((bmp.width - sw) / 2);
  const sy = focus === "top" ? 0 : focus === "bottom" ? bmp.height - sh : Math.round((bmp.height - sh) / 2);
  const w = Math.min(720, sw), h = Math.round(w / ratio);
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  c.getContext("2d")?.drawImage(bmp, sx, sy, sw, sh, 0, 0, w, h);
  bmp.close();
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("encode failed"))), "image/jpeg", 0.85));
}

// Add or replace a personal cover: pick a screenshot or photo, choose the crop, preview it, then save.
function CoverPickerInner({ resourceId, hasCover }: { resourceId: string; hasCover: boolean }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [focus, setFocus] = useState<Focus>("center");
  const [preview, setPreview] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!file) return;
    let url: string | null = null, live = true;
    makeCover(file, focus).then((b) => { if (!live) return; url = URL.createObjectURL(b); setBlob(b); setPreview(url); setMsg(""); })
      .catch(() => { if (live) setMsg("That picture could not be read. Try another one."); });
    return () => { live = false; if (url) URL.revokeObjectURL(url); };
  }, [file, focus]);

  function choose(f: File | undefined) {
    if (!f) return;
    if (!f.type.startsWith("image/") || f.size > 25 * 1024 * 1024) { setMsg("Choose an image under 25 MB."); return; }
    setFocus("center"); setFile(f);
  }
  function cancel() { setFile(null); setPreview(null); setBlob(null); if (input.current) input.current.value = ""; }

  async function save() {
    if (!blob) return;
    setBusy(true); setMsg("Saving…");
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setMsg("You are signed out. Sign in again."); setBusy(false); return; }
    const path = `${user.id}/${crypto.randomUUID()}-cover.jpg`;
    const up = await supabase.storage.from("resources").upload(path, blob, { contentType: "image/jpeg" });
    if (up.error) { setMsg("Upload failed. Check your connection and try again."); setBusy(false); return; }
    const res = await attachCover({ resourceId, path, name: "cover.jpg", mime: "image/jpeg", size: blob.size });
    if (!res.ok) { await supabase.storage.from("resources").remove([path]); setMsg("Could not save the cover."); setBusy(false); return; }
    cancel(); setBusy(false); setMsg("Cover saved.");
    router.refresh();
  }

  return (
    <div className="space-y-3">
      {preview ? (
        <div className="space-y-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="Cover preview" className="mx-auto aspect-[4/5] w-40 rounded-2xl object-cover shadow-raised" />
          <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label="Which part to keep">
            {(["top", "center", "bottom"] as Focus[]).map((f) => (
              <button key={f} type="button" onClick={() => setFocus(f)} aria-pressed={focus === f} className={`min-h-[40px] rounded-full border px-4 text-meta capitalize ${focus === f ? "border-ink bg-ink text-bg" : "border-line bg-surface"}`}>{f}</button>
            ))}
          </div>
          <div className="flex justify-center gap-2">
            <button type="button" onClick={save} disabled={busy} className="btn-primary">Use this cover</button>
            <button type="button" onClick={cancel} disabled={busy} className="btn-quiet">Cancel</button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <label className="btn-primary cursor-pointer" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); choose(e.dataTransfer.files[0]); }}>
            {hasCover ? "Replace cover" : "Add a screenshot or picture"}
            <input ref={input} type="file" accept="image/*" className="sr-only" onChange={(e) => choose(e.target.files?.[0])} />
          </label>
          {hasCover && (
            <form action={removeCover}><input type="hidden" name="id" value={resourceId} /><button className="btn-quiet" type="submit">Remove cover</button></form>
          )}
        </div>
      )}
      {msg && <p role="status" className="text-meta text-muted">{msg}</p>}
    </div>
  );
}

export function CoverPicker({ resourceId, hasCover, disabled }: { resourceId: string; hasCover: boolean; disabled?: boolean }) {
  if (disabled) return <p className="text-meta text-muted">Picture covers need a free account. You can still pick a cover colour.</p>;
  return <CoverPickerInner resourceId={resourceId} hasCover={hasCover} />;
}
