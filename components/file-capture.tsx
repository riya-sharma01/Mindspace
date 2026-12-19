"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { UploadCloud } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { createFileResource } from "@/lib/actions";
import { MAX_FILE_BYTES } from "@/lib/types";

type Item = { name: string; state: "uploading" | "saved" | "failed"; note?: string };

async function sha256(file: File) {
  const hash = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function FileCapture() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [reason, setReason] = useState("");
  const [tags, setTags] = useState("");
  const patch = (i: number, p: Partial<Item>) => setItems((cur) => cur.map((it, idx) => (idx === i ? { ...it, ...p } : it)));

  async function handle(files: FileList | null) {
    if (!files || !files.length) return;
    const list = Array.from(files);
    setItems(list.map((f) => ({ name: f.name, state: "uploading" })));
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      try {
        if (!user) throw new Error("You are signed out. Sign in again.");
        if (f.size > MAX_FILE_BYTES) throw new Error("Larger than 50 MB.");
        const hash = await sha256(f);
        const path = `${user.id}/${crypto.randomUUID()}-${f.name.replace(/[^\w.\-]+/g, "_")}`;
        const mime = f.type || (f.name.toLowerCase().endsWith(".md") ? "text/markdown" : "application/octet-stream");
        const up = await supabase.storage.from("resources").upload(path, f, { contentType: mime });
        if (up.error) throw new Error(/row-level security/i.test(up.error.message) ? "File uploads need a free account." : up.error.message);
        const res = await createFileResource({ path, name: f.name, mime, size: f.size, sha256: hash, reason, tags });
        if (!res.ok) { await supabase.storage.from("resources").remove([path]); throw new Error(res.error ?? "Could not save."); }
        patch(i, { state: "saved", note: res.duplicateOf ? `Possible duplicate of "${res.duplicateOf}". Both are kept.` : undefined });
      } catch (e) {
        patch(i, { state: "failed", note: e instanceof Error ? e.message : "Upload failed." });
      }
    }
    router.refresh();
    if (input.current) input.current.value = "";
  }

  return (
    <div className="space-y-3">
      <label onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); handle(e.dataTransfer.files); }}
        className="flex cursor-pointer flex-col items-center gap-2 rounded-panel border border-dashed border-line bg-bg p-6 text-center text-meta text-muted hover:border-accent">
        <UploadCloud size={22} aria-hidden />
        <span>Drop files here or choose files. PDF, Office, text, Markdown, images, audio and video, up to 50 MB each.</span>
        <input ref={input} type="file" multiple className="sr-only" onChange={(e) => handle(e.target.files)} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <input className="field" placeholder="Why are you saving these? (optional)" value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Reason for saving" />
        <input className="field" placeholder="Tags, separated by commas (optional)" value={tags} onChange={(e) => setTags(e.target.value)} aria-label="Tags" />
      </div>
      {items.length > 0 && (
        <ul className="space-y-1 text-meta" aria-live="polite">
          {items.map((it, i) => (
            <li key={i} className={it.state === "failed" ? "text-danger" : it.state === "saved" ? "text-success" : "text-muted"}>
              {it.name}: {it.state === "uploading" ? "uploading…" : it.state === "saved" ? "saved to inbox" : "failed"}{it.note ? `. ${it.note}` : ""}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
