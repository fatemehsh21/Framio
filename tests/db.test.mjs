import assert from "node:assert/strict";
import { test } from "node:test";

process.env.DATABASE_URL = "postgresql://test@127.0.0.1:1/test";
const { default: pool } = await import("../src/lib/db.ts");

test("the pool bounds connection waits and handles idle errors without logging connection details", async ({ mock }) => {
  const log = mock.method(console, "error", () => {});
  try {
    assert.equal(pool.options.connectionTimeoutMillis, 5_000);
    assert.equal(pool.emit("error", new Error("private connection details")), true);
    assert.equal(log.mock.callCount(), 1);
    assert.doesNotMatch(log.mock.calls[0].arguments.join(" "), /private connection details/);
  } finally {
    await pool.end();
  }
});
