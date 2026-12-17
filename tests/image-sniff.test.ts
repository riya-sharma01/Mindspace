import { test } from "node:test";
import assert from "node:assert/strict";
import { sniffImage } from "../lib/image-sniff.ts";

const bytes = (...n: number[]) => new Uint8Array(n);
test("recognises real images by signature", () => {
  assert.equal(sniffImage(bytes(0xff, 0xd8, 0xff, 0xe0)), "image/jpeg");
  assert.equal(sniffImage(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0)), "image/png");
  assert.equal(sniffImage(new TextEncoder().encode("GIF89a....")), "image/gif");
  assert.equal(sniffImage(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 ")), "image/webp");
});
test("rejects SVG, HTML, scripts and empty data even if labelled as images", () => {
  for (const s of ["<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>", "<!doctype html><html>", "#!/bin/sh", "RIFF....WAVE", ""])
    assert.equal(sniffImage(new TextEncoder().encode(s)), null, s);
});
