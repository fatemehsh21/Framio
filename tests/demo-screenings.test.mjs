import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { ensureDemoScreenings, isDemoMovie } from "../src/lib/demo-screenings.ts";

const firstMovie = "demo-last-tram";
const secondMovie = "demo-orbit";
const now = new Date("2030-12-31T17:59:59Z");
const firstWeek = [
  "2030-12-31T18:00:00.000Z",
  "2031-01-01T18:00:00.000Z",
  "2031-01-02T18:00:00.000Z",
  "2031-01-03T18:00:00.000Z",
  "2031-01-04T18:00:00.000Z",
  "2031-01-05T18:00:00.000Z",
  "2031-01-06T18:00:00.000Z",
];

// This stub models the pg boundary, including the unique key, without a database.
function scheduleFixture({ movies = [firstMovie], existing = [], beforeReturningRead } = {}) {
  const screenings = [...existing];
  const inserts = [];
  let reads = 0;
  const db = {
    async query(sql, params) {
      if (sql.startsWith("SELECT")) {
        reads++;
        assert.match(sql, /LEFT JOIN public\.screenings/);
        assert.match(sql, /s\.starts_at > \$2 AND s\.starts_at < \$3/);
        assert.match(sql, /WHERE m\.id = ANY\(\$1::text\[\]\)/);
        const [ids, from, until] = params;
        const rows = movies.filter((id) => ids.includes(id)).flatMap((movieId) => {
          const visible = screenings
            .filter((row) => row.movieId === movieId && row.startsAt > new Date(from) && row.startsAt < new Date(until))
            .map(({ movieId, startsAt }) => ({ movieId, startsAt }));
          return visible.length ? visible : [{ movieId, startsAt: null }];
        });
        await beforeReturningRead?.();
        return { rows };
      }
      assert.match(sql, /^INSERT INTO public\.screenings \(movie_id, starts_at, capacity\)/);
      assert.match(sql, /WHERE starts_at > statement_timestamp\(\)/);
      assert.match(sql, /ORDER BY movie_id, starts_at/);
      assert.match(sql, /ON CONFLICT \(movie_id, starts_at\) DO NOTHING$/);
      const [ids, starts, capacity] = params;
      assert.equal(ids.length, starts.length);
      inserts.push(params);
      for (const [index, movieId] of ids.entries()) {
        const startsAt = new Date(starts[index]);
        if (!screenings.some((row) => row.movieId === movieId && +row.startsAt === +startsAt)) {
          screenings.push({ id: 100 + screenings.length, movieId, startsAt, capacity });
        }
      }
      return { rows: [] };
    },
  };
  return { db, screenings, inserts, get reads() { return reads; } };
}

test("the schedule uses the current seed IDs and the existing database uniqueness constraint", async () => {
  const seed = await readFile(new URL("../database/seed.sql", import.meta.url), "utf8");
  const ids = [...seed.matchAll(/\('(demo-[^']+)',/g)].map((match) => match[1]);
  assert.equal(ids.length, 10);
  for (const id of ids) assert.ok(isDemoMovie(id));
  assert.ok(!isDemoMovie("demo-user-added"));
  const schema = await readFile(new URL("../database/schema.sql", import.meta.url), "utf8");
  assert.match(schema, /CREATE TABLE public\.screenings\s*\([\s\S]*?UNIQUE \(movie_id, starts_at\)\s*\n\);/);
});

test("fills seven future UTC days for every seeded movie present and skips other movies", async () => {
  const fixture = scheduleFixture({ movies: [firstMovie, secondMovie, "demo-user-added", "custom"] });
  await ensureDemoScreenings(fixture.db, now);

  for (const movieId of [firstMovie, secondMovie]) {
    const screenings = fixture.screenings.filter((row) => row.movieId === movieId);
    assert.deepEqual(screenings.map(({ startsAt }) => startsAt.toISOString()), firstWeek);
    assert.ok(screenings.every(({ startsAt, capacity }) => startsAt > now && capacity === 80));
  }
  assert.equal(fixture.screenings.length, 14);
  assert.equal(fixture.inserts.length, 1);
});

test("rolls forward at the slot boundary, inserts just the new day, and keeps stable existing IDs", async () => {
  const fixture = scheduleFixture();
  await ensureDemoScreenings(fixture.db, now);
  const initial = structuredClone(fixture.screenings);
  await ensureDemoScreenings(fixture.db, now);
  assert.equal(fixture.reads, 2);
  assert.equal(fixture.inserts.length, 1);

  await ensureDemoScreenings(fixture.db, new Date(firstWeek[0]));
  assert.deepEqual(fixture.inserts[1][1], ["2031-01-07T18:00:00.000Z"]);
  assert.deepEqual(fixture.screenings.slice(0, 7), initial);
});

test("fills only missing UTC days and preserves booked existing screenings and historical seats", async () => {
  const existing = [
    {
      id: 17, movieId: firstMovie, startsAt: new Date("2031-01-02T21:30:00-02:00"), capacity: 80, priceCents: 900,
      bookings: [{ id: 21, seats: ["A1"] }],
    },
    {
      id: 18, movieId: firstMovie, startsAt: new Date("2030-12-31T15:00:00Z"), capacity: 80,
      bookings: [{ id: 22, seats: ["B2"] }],
    },
    { id: 19, movieId: firstMovie, startsAt: new Date("2031-01-07T00:00:00Z"), capacity: 80 },
  ];
  const original = structuredClone(existing);
  const fixture = scheduleFixture({ existing });

  await ensureDemoScreenings(fixture.db, now);
  assert.deepEqual(fixture.inserts[0][1], firstWeek.filter((slot) => !slot.startsWith("2031-01-02")));
  assert.deepEqual(fixture.screenings.slice(0, existing.length), original);
});

test("overlapping refreshes use the same conflict keys after reading the same gaps", { timeout: 3000 }, async () => {
  const readGate = Promise.withResolvers();
  let readers = 0;
  const fixture = scheduleFixture({
    async beforeReturningRead() {
      if (++readers === 2) readGate.resolve();
      await readGate.promise;
    },
  });
  await Promise.all([ensureDemoScreenings(fixture.db, now), ensureDemoScreenings(fixture.db, now)]);
  assert.equal(fixture.inserts.length, 2);
  assert.deepEqual(fixture.inserts[0], fixture.inserts[1]);
  assert.equal(fixture.screenings.length, 7);
});
