import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRemindAt } from "../lib/remind.ts";

const now = Date.parse("2026-12-20T10:00:00Z");
test("accepts a time in the future and returns an ISO string", () => {
  assert.equal(parseRemindAt("2026-12-20T12:00:00Z", now), "2026-12-20T12:00:00.000Z");
  assert.equal(parseRemindAt("2026-12-20T09:59:30Z", now), "2026-12-20T09:59:30.000Z"); // within the 1 minute grace
});
test("refuses the past, far future, empty and garbage", () => {
  assert.equal(parseRemindAt("2026-12-20T09:00:00Z", now), null);
  assert.equal(parseRemindAt("2028-12-20T09:00:00Z", now), null);
  for (const v of ["", null, undefined, "not a date", "2026-13-45"]) assert.equal(parseRemindAt(v as string, now), null, String(v));
});
