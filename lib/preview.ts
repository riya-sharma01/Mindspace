import dns from "node:dns/promises";
import net from "node:net";

const UA = "Mozilla/5.0 (compatible; MindspaceLinkPreview/1.0)";

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  if (net.isIPv6(ip)) { const x = ip.toLowerCase(); return x === "::1" || x === "::" || x.startsWith("fc") || x.startsWith("fd") || x.startsWith("fe80") || x.startsWith("::ffff:"); }
  return true;
}

// Fetches a public web address only. Every hop (including redirects) is checked so the server can't be pointed at private networks.
async function safeFetch(start: URL, accept: string, timeout = 4000): Promise<Response | { error: string }> {
  let u = start;
  for (let i = 0; i < 4; i++) {
    if (!["http:", "https:"].includes(u.protocol)) return { error: "not a web link" };
    const host = u.hostname.replace(/^\[|\]$/g, "");
    try {
      if (net.isIP(host)) { if (isPrivateIp(host)) return { error: "private address" }; }
      else {
        const addrs = await dns.lookup(host, { all: true });
        if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) return { error: "private address" };
      }
      const res = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(timeout), headers: { "User-Agent": UA, Accept: accept } });
      const loc = res.headers.get("location");
      if (res.status >= 300 && res.status < 400 && loc) { u = new URL(loc, u); continue; }
      return res;
    } catch { return { error: "the site did not answer" }; }
  }
  return { error: "too many redirects" };
}

async function readLimited(res: Response, max: number): Promise<Uint8Array> {
  const reader = res.body?.getReader();
  if (!reader) return new Uint8Array(0);
  const chunks: Uint8Array[] = []; let n = 0;
  while (n < max) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); n += value.length; }
  await reader.cancel().catch(() => {});
  const out = new Uint8Array(Math.min(n, max)); let o = 0;
  for (const c of chunks) { const take = Math.min(c.length, out.length - o); out.set(c.subarray(0, take), o); o += take; if (o >= out.length) break; }
  return out;
}

const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
function tag(html: string, keys: string[]): string | undefined {
  for (const k of keys) {
    const m = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${k}["'][^>]*content=["']([^"']*)["']`, "i")) ?? html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${k}["']`, "i"));
    if (m?.[1]) return decode(m[1]);
  }
}

// Reads the preview tags many sites publish for link sharing. Login walls (for example Instagram) often hide them.
export async function fetchPageMeta(u: URL): Promise<{ title?: string; thumb?: string; why?: string }> {
  const res = await safeFetch(u, "text/html,application/xhtml+xml");
  if ("error" in res) return { why: res.error };
  if (!res.ok) return { why: `the site said ${res.status}` };
  if (!(res.headers.get("content-type") ?? "").includes("html")) return { why: "not a web page" };
  const html = new TextDecoder("utf-8").decode(await readLimited(res, 400_000));
  let title = tag(html, ["og:title", "twitter:title"]) ?? decode(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? "");
  if (/^(log ?in|sign ?in|instagram|facebook|tiktok|just a moment|access denied)\b/i.test(title)) title = "";
  let thumb = tag(html, ["og:image", "og:image:url", "twitter:image"]);
  if (thumb) { try { thumb = new URL(thumb, u).toString(); } catch { thumb = undefined; } }
  return { title: title ? title.slice(0, 200) : undefined, thumb, why: title || thumb ? undefined : "the site did not share a preview" };
}

export async function downloadImage(u: URL): Promise<{ bytes: Uint8Array; type: string } | null> {
  const res = await safeFetch(u, "image/*", 5000);
  if ("error" in res || !res.ok) return null;
  const type = (res.headers.get("content-type") ?? "").split(";")[0];
  if (!type.startsWith("image/")) return null;
  const max = 3_000_000, bytes = await readLimited(res, max);
  return bytes.length === 0 || bytes.length >= max ? null : { bytes, type };
}
