import { httpGet, BlockedError } from "@/lib/net-guard";
import { sniffImage } from "@/lib/image-sniff";

const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
function tag(html: string, keys: string[]): string | undefined {
  for (const k of keys) {
    const m = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${k}["'][^>]*content=["']([^"']*)["']`, "i")) ?? html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${k}["']`, "i"));
    if (m?.[1]) return decode(m[1]);
  }
}
const why = (e: unknown) => (e instanceof BlockedError ? "that address is not allowed" : "the site did not answer");

// Reads the preview tags many sites publish for link sharing. Login walls (for example Instagram) often hide them.
export async function fetchPageMeta(u: URL): Promise<{ title?: string; thumb?: string; why?: string }> {
  try {
    const r = await httpGet(u, { accept: "text/html,application/xhtml+xml", maxBytes: 400_000, truncate: true, totalMs: 6000 });
    if (r.status < 200 || r.status >= 300) return { why: `the site said ${r.status}` };
    if (!String(r.headers["content-type"] ?? "").includes("html")) return { why: "not a web page" };
    const html = r.body.toString("utf8");
    let title = tag(html, ["og:title", "twitter:title"]) ?? decode(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? "");
    if (/^(log ?in|sign ?in|instagram|facebook|tiktok|just a moment|access denied)\b/i.test(title)) title = "";
    let thumb = tag(html, ["og:image", "og:image:url", "twitter:image"]);
    if (thumb) { try { thumb = new URL(thumb, r.url).toString(); } catch { thumb = undefined; } }
    return { title: title ? title.slice(0, 200) : undefined, thumb, why: title || thumb ? undefined : "the site did not share a preview" };
  } catch (e) { return { why: why(e) }; }
}

// Downloads a preview picture. The type comes from the file's own bytes (not the Content-Type header); SVG and anything else is refused.
export async function downloadImage(u: URL): Promise<{ bytes: Uint8Array; type: string } | null> {
  try {
    const r = await httpGet(u, { accept: "image/*", maxBytes: 3_000_000, totalMs: 7000 });
    if (r.status < 200 || r.status >= 300 || r.body.length === 0) return null;
    const bytes = new Uint8Array(r.body);
    const type = sniffImage(bytes);
    return type ? { bytes, type } : null;
  } catch { return null; }
}
