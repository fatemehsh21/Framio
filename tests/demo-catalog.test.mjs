import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import sharp from "sharp";
import { isDemoMovie } from "../src/lib/demo-screenings.ts";

test("both SQL files carry the same demo metadata and reference ten local 2:3 WebP posters", async () => {
  const seed = await readFile(new URL("../database/seed.sql", import.meta.url), "utf8");
  const update = await readFile(new URL("../database/003-demo-catalog.sql", import.meta.url), "utf8");
  const demoRows = /^\s*\('(?<id>demo-[a-z-]+)', .+, '(?<path>\/images\/movies\/[a-z-]+\.webp)'\),?$/gm;
  const entries = [...seed.matchAll(demoRows)];
  assert.equal(entries.length, 10);
  assert.deepEqual(
    [...update.matchAll(demoRows)].map(([row]) => row.trim()),
    entries.map(([row]) => row.trim()),
  );

  const posters = new URL("../public/images/movies/", import.meta.url);
  const entriesById = new Set(entries.map(({ groups }) => groups.id));
  assert.equal(entriesById.size, entries.length);
  for (const { groups: { id, path } } of entries) {
    assert.ok(isDemoMovie(id), id);
    assert.equal(path, `/images/movies/${id}.webp`);
    const filename = `${id}.webp`;
    const bytes = await readFile(new URL(filename, posters));
    const { width, height, format } = await sharp(bytes).metadata();
    assert.equal(format, "webp", filename);
    assert.ok(width >= 640, filename);
    assert.equal(width * 3, height * 2, filename);
  }
});
