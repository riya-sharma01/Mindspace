import { test } from "node:test";
import assert from "node:assert/strict";
import { isPublicAddress, makeGuardedLookup, httpGet, parseIPv6 } from "../lib/net-guard.ts";

test("public addresses are allowed", () => {
  for (const ip of ["8.8.8.8", "1.1.1.1", "93.184.216.34", "172.15.0.1", "172.32.0.1", "2606:4700:4700::1111", "2001:4860:4860::8888", "::ffff:8.8.8.8"])
    assert.equal(isPublicAddress(ip), true, ip);
});

test("private, loopback, link-local, metadata and special addresses are refused", () => {
  const bad = ["127.0.0.1", "127.255.255.254", "10.0.0.1", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0",
    "224.0.0.1", "255.255.255.255", "198.18.0.1", "192.0.2.1", "203.0.113.5",
    "::1", "::", "fe80::1", "fc00::1", "fd12:3456::1", "ff02::1", "fec0::1", "2001:db8::1", "2001::1",
    "::ffff:127.0.0.1", "::ffff:7f00:1", "::ffff:10.0.0.1", "::ffff:169.254.169.254", "::127.0.0.1",
    "64:ff9b::7f00:1", "64:ff9b::a9fe:a9fe", "2002:7f00:1::1", "2002:a9fe:a9fe::1", "fe80::1%eth0", "[::1]", "garbage", "", "999.1.1.1"];
  for (const ip of bad) assert.equal(isPublicAddress(ip), false, ip);
});

test("IPv6 parser handles compression and embedded IPv4", () => {
  assert.deepEqual(parseIPv6("::1"), [0, 0, 0, 0, 0, 0, 0, 1]);
  assert.deepEqual(parseIPv6("::ffff:1.2.3.4"), [0, 0, 0, 0, 0, 0xffff, 0x0102, 0x0304]);
  assert.equal(parseIPv6("1:2:3:4:5:6:7:8:9"), null);
  assert.equal(parseIPv6("1::2::3"), null);
});

const resolverOf = (addrs: string[]) => (_h: string, cb: (e: null, a: { address: string; family: number }[]) => void) =>
  cb(null, addrs.map((address) => ({ address, family: address.includes(":") ? 6 : 4 })));
const run = (lookup: ReturnType<typeof makeGuardedLookup>, all: boolean) =>
  new Promise<{ err: Error | null; res?: unknown }>((resolve) => lookup("x.test", { all }, (err, a) => resolve({ err, res: a })));

test("guarded lookup passes only when every answer is public", async () => {
  const ok = await run(makeGuardedLookup(resolverOf(["8.8.8.8"])), false);
  assert.equal(ok.err, null); assert.equal(ok.res, "8.8.8.8");
  const all = await run(makeGuardedLookup(resolverOf(["8.8.8.8", "1.1.1.1"])), true);
  assert.equal(all.err, null); assert.equal((all.res as unknown[]).length, 2);
});

test("guarded lookup refuses a rebinding-style mixed answer and private answers", async () => {
  assert.match((await run(makeGuardedLookup(resolverOf(["8.8.8.8", "127.0.0.1"])), true)).err?.message ?? "", /blocked address/);
  assert.match((await run(makeGuardedLookup(resolverOf(["10.1.2.3"])), false)).err?.message ?? "", /blocked address/);
  assert.match((await run(makeGuardedLookup(resolverOf(["::ffff:127.0.0.1"])), false)).err?.message ?? "", /blocked address/);
  assert.match((await run(makeGuardedLookup(resolverOf([])), false)).err?.message ?? "", /blocked address/);
});

test("httpGet refuses unsafe URLs before any request is made", async () => {
  const urls = ["http://127.0.0.1/", "http://localhost/", "http://[::1]/", "http://169.254.169.254/latest/meta-data/", "ftp://example.com/", "file:///etc/passwd",
    "http://user:pass@example.com/", "https://example.com:8443/", "http://2130706433/", "http://0x7f.0.0.1/", "http://[::ffff:7f00:1]/", "http://printer.local/"];
  for (const u of urls) await assert.rejects(httpGet(u, { accept: "*/*", maxBytes: 1000 }), /blocked/, u);
});

test("httpGet refuses a hostname whose DNS answer is private (checked at connect time)", async () => {
  const lookup = makeGuardedLookup(resolverOf(["192.168.0.10"]));
  await assert.rejects(httpGet("http://evil.test/", { accept: "*/*", maxBytes: 1000, lookup }), /blocked address/);
});
