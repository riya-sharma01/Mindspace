// Only same-site paths are allowed as redirect targets (prevents open redirects).
export function safePath(v: string | null | undefined, fallback = "/"): string {
  const s = (v ?? "").trim();
  if (!s.startsWith("/") || s.startsWith("//") || /[\u0000-\u001f\u007f\\]/.test(s)) return fallback;
  try {
    const u = new URL(s, "http://base.invalid");
    return u.origin === "http://base.invalid" ? u.pathname + u.search + u.hash : fallback;
  } catch { return fallback; }
}
