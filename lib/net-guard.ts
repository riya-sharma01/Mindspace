// Outbound HTTP for link previews, hardened against SSRF.
// - The address that is validated is the address that is connected to (checked inside the socket's own DNS lookup),
//   so a DNS answer that changes between "check" and "connect" cannot reach a private network.
// - Every redirect hop is re-validated. Only http/https on ports 80/443, no credentials in URLs.
// - Hard limits on time and bytes.
import dns from "node:dns";
import net from "node:net";
import http from "node:http";
import https from "node:https";

export class BlockedError extends Error { code = "EBLOCKED"; }
export class TooLargeError extends Error { code = "ETOOLARGE"; }

const UA = "Mozilla/5.0 (compatible; MindspaceLinkPreview/1.0)";

function v4Parts(ip: string): number[] | null {
  const p = ip.split(".");
  if (p.length !== 4) return null;
  const n = p.map((x) => (/^\d{1,3}$/.test(x) ? Number(x) : NaN));
  return n.every((x) => x >= 0 && x <= 255) ? n : null;
}

function publicV4(p: number[]): boolean {
  const [a, b, c] = p;
  if (a === 0 || a === 10 || a === 127) return false;
  if (a === 100 && b >= 64 && b <= 127) return false;
  if (a === 169 && b === 254) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return false;
  if (a === 192 && b === 88 && c === 99) return false;
  if (a === 192 && b === 168) return false;
  if (a === 198 && (b === 18 || b === 19)) return false;
  if (a === 198 && b === 51 && c === 100) return false;
  if (a === 203 && b === 0 && c === 113) return false;
  if (a >= 224) return false;
  return true;
}

export function parseIPv6(input: string): number[] | null {
  let s = input.split("%")[0].toLowerCase();
  if (s.startsWith("[") && s.endsWith("]")) s = s.slice(1, -1);
  if (s.includes(".")) {
    const i = s.lastIndexOf(":");
    const v4 = v4Parts(s.slice(i + 1));
    if (!v4) return null;
    s = s.slice(0, i + 1) + (((v4[0] << 8) | v4[1]).toString(16)) + ":" + (((v4[2] << 8) | v4[3]).toString(16));
  }
  const halves = s.split("::");
  if (halves.length > 2) return null;
  const groups = (x: string) => (x === "" ? [] : x.split(":"));
  const head = groups(halves[0]);
  const tail = halves.length === 2 ? groups(halves[1]) : [];
  let all: string[];
  if (halves.length === 2) {
    const missing = 8 - head.length - tail.length;
    if (missing < 1) return null;
    all = [...head, ...Array<string>(missing).fill("0"), ...tail];
  } else all = head;
  if (all.length !== 8) return null;
  const out = all.map((g) => (/^[0-9a-f]{1,4}$/.test(g) ? parseInt(g, 16) : NaN));
  return out.some(Number.isNaN) ? null : out;
}

function publicV6(g: number[]): boolean {
  const v4 = (hi: number, lo: number) => [hi >> 8, hi & 255, lo >> 8, lo & 255];
  if (g.slice(0, 5).every((x) => x === 0)) return g[5] === 0xffff ? publicV4(v4(g[6], g[7])) : false; // ::, ::1, v4-mapped, v4-compatible
  if (g[0] === 0x64 && g[1] === 0xff9b && g.slice(2, 6).every((x) => x === 0)) return publicV4(v4(g[6], g[7])); // NAT64
  if ((g[0] & 0xe000) !== 0x2000) return false; // only global unicast 2000::/3 (excludes fc00::/7, fe80::/10, ff00::/8, ...)
  if (g[0] === 0x2001 && g[1] < 0x0200) return false; // 2001::/23 (Teredo and other special use)
  if (g[0] === 0x2001 && g[1] === 0x0db8) return false; // documentation
  if (g[0] === 0x2002) return publicV4(v4(g[1], g[2])); // 6to4 carries an IPv4 address
  if (g[0] === 0x3fff && g[1] < 0x1000) return false; // documentation
  return true;
}

export function isPublicAddress(ip: string): boolean {
  const a = v4Parts(ip);
  if (a) return publicV4(a);
  const b = parseIPv6(ip);
  return b ? publicV6(b) : false;
}

type Addr = { address: string; family: number };
export type Resolver = (host: string, cb: (err: NodeJS.ErrnoException | null, addrs: Addr[]) => void) => void;
export type GuardedLookup = (hostname: string, options: { all?: boolean }, callback: (err: Error | null, address?: string | Addr[], family?: number) => void) => void;

const defaultResolver: Resolver = (host, cb) => dns.lookup(host, { all: true, verbatim: true }, (err, addrs) => cb(err, (addrs ?? []) as Addr[]));

// Used as the socket's DNS lookup: refuses unless EVERY resolved address is public.
export function makeGuardedLookup(resolver: Resolver = defaultResolver): GuardedLookup {
  return (hostname, options, callback) => {
    resolver(hostname, (err, addrs) => {
      if (err) return callback(err);
      if (!addrs.length || addrs.some((a) => !isPublicAddress(a.address))) return callback(new BlockedError("blocked address"));
      if (options && options.all) return callback(null, addrs);
      callback(null, addrs[0].address, addrs[0].family);
    });
  };
}

export type GetOptions = { accept: string; maxBytes: number; truncate?: boolean; totalMs?: number; maxRedirects?: number; lookup?: GuardedLookup };
export type GetResult = { status: number; headers: http.IncomingHttpHeaders; body: Buffer; url: URL };

function checkUrl(u: URL) {
  if (u.protocol !== "http:" && u.protocol !== "https:") throw new BlockedError("blocked protocol");
  if (u.username || u.password) throw new BlockedError("blocked credentials");
  if (u.port && u.port !== "80" && u.port !== "443") throw new BlockedError("blocked port");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) throw new BlockedError("blocked host");
  if (net.isIP(host) && !isPublicAddress(host)) throw new BlockedError("blocked address");
}

type Hop = { accept: string; maxBytes: number; truncate: boolean; timeoutMs: number; lookup: GuardedLookup };

function once(u: URL, o: Hop): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: Buffer }> {
  return new Promise((resolve, reject) => {
    let done = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = (fn: () => void) => { if (done) return; done = true; if (timer) clearTimeout(timer); fn(); };
    const mod = u.protocol === "https:" ? https : http;
    const req = mod.request({
      protocol: u.protocol, hostname: u.hostname.replace(/^\[|\]$/g, ""), port: u.port || undefined, path: u.pathname + u.search, method: "GET", agent: false,
      headers: { "User-Agent": UA, Accept: o.accept, "Accept-Encoding": "identity" },
      lookup: o.lookup as unknown as net.LookupFunction,
    }, (res) => {
      const status = res.statusCode ?? 0;
      if (status >= 300 && status < 400) { finish(() => resolve({ status, headers: res.headers, body: Buffer.alloc(0) })); res.destroy(); return; }
      const declared = Number(res.headers["content-length"] ?? 0);
      if (!o.truncate && declared > o.maxBytes) { finish(() => reject(new TooLargeError("response too large"))); res.destroy(); return; }
      const chunks: Buffer[] = [];
      let n = 0;
      res.on("data", (c: Buffer) => {
        if (done) return;
        n += c.length;
        if (n > o.maxBytes) {
          if (o.truncate) { chunks.push(c.subarray(0, c.length - (n - o.maxBytes))); finish(() => resolve({ status, headers: res.headers, body: Buffer.concat(chunks) })); }
          else finish(() => reject(new TooLargeError("response too large")));
          res.destroy();
          return;
        }
        chunks.push(c);
      });
      res.on("end", () => finish(() => resolve({ status, headers: res.headers, body: Buffer.concat(chunks) })));
      res.on("error", (e) => finish(() => reject(e)));
    });
    req.on("error", (e) => finish(() => reject(e)));
    timer = setTimeout(() => { finish(() => reject(new Error("timeout"))); req.destroy(); }, o.timeoutMs);
    req.end();
  });
}

export async function httpGet(start: string | URL, opts: GetOptions): Promise<GetResult> {
  const lookup = opts.lookup ?? makeGuardedLookup();
  const deadline = Date.now() + (opts.totalMs ?? 8000);
  let u = new URL(String(start));
  for (let hop = 0; hop <= (opts.maxRedirects ?? 3); hop++) {
    checkUrl(u);
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new Error("timeout");
    const r = await once(u, { accept: opts.accept, maxBytes: opts.maxBytes, truncate: !!opts.truncate, timeoutMs: remaining, lookup });
    const loc = r.headers.location;
    if (r.status >= 300 && r.status < 400 && loc) { u = new URL(Array.isArray(loc) ? loc[0] : loc, u); continue; }
    return { ...r, url: u };
  }
  throw new Error("too many redirects");
}
