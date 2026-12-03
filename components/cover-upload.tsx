"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { attachCover } from "@/lib/actions";

// Instagram and TikTok don't share a preview, so you can add your own picture (for example a screenshot).
export function CoverUpload({ resourceId }: { resourceId: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  async function pick(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 10 * 1024 * 1024) { setMsg("Choose an image under 10 MB."); return; }
    setMsg("Uploading…");
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setMsg("You are signed out. Sign in again."); return; }
    const path = `${user.id}/${crypto.randomUUID()}-cover-${file.name.replace(/[^\w.\-]+/g, "_")}`;
    const up = await supabase.storage.from("resources").upload(path, file, { contentType: file.type });
    if (up.error) { setMsg("Upload failed. Check your connection and try again."); return; }
    const res = await attachCover({ resourceId, path, name: file.name, mime: file.type, size: file.size });
    if (!res.ok) { await supabase.storage.from("resources").remove([path]); setMsg("Could not save the picture."); return; }
    setMsg("Picture added. It now shows on your board.");
    router.refresh();
  }
  return (
    <div className="space-y-2">
      <label className="btn-quiet cursor-pointer">Choose a picture<input type="file" accept="image/*" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} /></label>
      {msg && <p role="status" className="text-meta text-muted">{msg}</p>}
    </div>
  );
}
