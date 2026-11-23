import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { mock, test } from "node:test";

const query = mock.fn(async () => ({ rows: [] }));
const poolModule = "data:text/javascript,export default {query:globalThis.cineEntryTestQuery}";
const emptyModule = "data:text/javascript,export {}";
globalThis.cineEntryTestQuery = query;

// Stub the Next.js module boundary and the PostgreSQL pool for these unit tests.
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "server-only") return { url: emptyModule, shortCircuit: true };
    if (specifier === "@/lib/db") return { url: poolModule, shortCircuit: true };
    return nextResolve(specifier, context);
  },
});

const movies = await import("../src/lib/movies.ts").finally(() => {
  hooks.deregister();
  delete globalThis.cineEntryTestQuery;
});

const sample = {
  id: "demo-movie",
  title: "Demo Movie",
  description: "Fictional test data.",
  category: "Drama",
  durationMinutes: 90,
  posterPath: null,
};

test("returns ordered catalog rows and handles an empty catalog", async () => {
  query.mock.mockImplementationOnce(async () => ({ rows: [sample] }));
  assert.deepEqual(await movies.listMovies(), [sample]);
  assert.match(query.mock.calls.at(-1).arguments[0], /public\.movies ORDER BY title, id/);
  assert.deepEqual(await movies.listMovies(), []);
});

test("finds movie details and returns null for a missing ID without interpolating it", async () => {
  query.mock.mockImplementationOnce(async () => ({ rows: [sample] }));
  assert.deepEqual(await movies.getMovie(sample.id), sample);
  const missingId = "demo-movie's-unknown-id";
  assert.equal(await movies.getMovie(missingId), null);
  const [sql, params] = query.mock.calls.at(-1).arguments;
  assert.match(sql, /WHERE id = \$1/);
  assert.ok(!sql.includes(missingId));
  assert.deepEqual(params, [missingId]);
});

test("returns only the selected movie's upcoming screenings in chronological order", async () => {
  const screening = { id: 1, movieId: sample.id, startsAt: new Date("2030-12-01T18:00:00Z"), capacity: 40 };
  query.mock.mockImplementationOnce(async () => ({ rows: [screening] }));
  assert.deepEqual(await movies.listScreenings(sample.id), [screening]);
  const [sql, params] = query.mock.calls.at(-1).arguments;
  assert.match(sql, /movie_id = \$1 AND starts_at >= CURRENT_TIMESTAMP/);
  assert.match(sql, /ORDER BY starts_at, id/);
  assert.deepEqual(params, [sample.id]);
});
