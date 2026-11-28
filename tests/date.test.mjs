import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import { formatUtcDate } from "../src/lib/date.ts";

test("formats the requested date-fns patterns in US English", () => {
  const date = new Date("2032-06-04T17:15:00Z");
  const patterns = ["MMM d, yyyy", "EEEE, MMMM d, yyyy", "MM/dd/yyyy", "h:mm a", "MMM d, yyyy 'at' h:mm a"];

  assert.deepEqual(patterns.map((pattern) => formatUtcDate(date, pattern)), [
    "Jun 4, 2032",
    "Friday, June 4, 2032",
    "06/04/2032",
    "5:15 PM",
    "Jun 4, 2032 at 5:15 PM",
  ]);
  assert.equal(date.toISOString(), "2032-06-04T17:15:00.000Z");
});

test("handles noon, midnight, and the UTC year boundary", () => {
  const pattern = "MMM d, yyyy 'at' h:mm a";

  assert.equal(formatUtcDate(new Date("2025-12-31T23:59:00Z"), pattern), "Dec 31, 2025 at 11:59 PM");
  assert.equal(formatUtcDate(new Date("2026-01-01T00:00:00Z"), pattern), "Jan 1, 2026 at 12:00 AM");
  assert.equal(formatUtcDate(new Date("2026-01-01T12:00:00Z"), pattern), "Jan 1, 2026 at 12:00 PM");
});

test("outputs UTC under different host timezones, including a local DST gap", () => {
  const moduleUrl = new URL("../src/lib/date.ts", import.meta.url).href;
  const script = `
    import { formatUtcDate } from ${JSON.stringify(moduleUrl)};
    const date = new Date("2024-03-10T02:30:00Z");
    console.log(JSON.stringify([
      date.getTimezoneOffset(),
      formatUtcDate(date, "MMM d, yyyy 'at' h:mm a XXX"),
      formatUtcDate(date, "DDD RRRR-'W'II-i"),
    ]));
  `;

  for (const [timezone, localOffset] of [["America/Los_Angeles", 480], ["Asia/Tehran", -210]]) {
    const output = execFileSync(process.execPath, ["--input-type=module", "--eval", script], {
      encoding: "utf8",
      env: { ...process.env, TZ: timezone },
      stdio: ["ignore", "pipe", "pipe"],
    });
    assert.deepEqual(JSON.parse(output), [localOffset, "Mar 10, 2024 at 2:30 AM Z", "070 2024-W10-7"]);
  }
});
