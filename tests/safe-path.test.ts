import { test } from "node:test";
import assert from "node:assert/strict";
import { safePath } from "../lib/safe-path.ts";

test("same-site paths are kept", () => {
  assert.equal(safePath("/library?tag=cooking#x", "/"), "/library?tag=cooking#x");
  assert.equal(safePath("/", "/x"), "/");
});
test("open-redirect tricks fall back", () => {
  for (const v of ["//evil.com", "/\\evil.com", "https://evil.com", "javascript:alert(1)", "evil.com", "/\t/evil.com", "/\n/evil.com", "///evil.com", "", null, undefined, "/%0d%0aSet-Cookie:x=1" ])
    assert.equal(safePath(v as string, "/safe"), v === "/%0d%0aSet-Cookie:x=1" ? "/%0d%0aSet-Cookie:x=1" : "/safe", String(v));
});
