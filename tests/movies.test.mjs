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
  const before = query.mock.callCount();
  query.mock.mockImplementationOnce(async () => ({ rows: [screening] }));
  assert.deepEqual(await movies.listScreenings(sample.id), [screening]);
  assert.equal(query.mock.callCount(), before + 1);
  const [sql, params] = query.mock.calls.at(-1).arguments;
  assert.match(sql, /movie_id = \$1 AND starts_at > CURRENT_TIMESTAMP/);
  assert.match(sql, /ORDER BY starts_at, id/);
  assert.deepEqual(params, [sample.id]);
});

test("refreshes the schedule before listing showtimes for a seeded movie", async () => {
  const demoId = "demo-last-tram";
  const before = query.mock.callCount();
  query.mock.mockImplementationOnce(async () => ({ rows: [{ movieId: demoId, startsAt: null }] }), before);
  query.mock.mockImplementationOnce(async () => ({ rows: [] }), before + 1);
  query.mock.mockImplementationOnce(async () => ({ rows: [{ id: 123, movieId: demoId }] }), before + 2);
  assert.deepEqual(await movies.listScreenings(demoId), [{ id: 123, movieId: demoId }]);
  const calls = query.mock.calls.slice(before);
  assert.equal(calls.length, 3);
  const [[read], [insert, [ids, starts, capacity]], [list, listParams]] = calls.map((call) => call.arguments);
  assert.match(read, /LEFT JOIN public\.screenings/);
  assert.match(insert, /^INSERT INTO public\.screenings/);
  assert.deepEqual(ids, Array(7).fill(demoId));
  assert.equal(starts.length, 7);
  assert.equal(capacity, 80);
  assert.match(list, /FROM public\.screenings/);
  assert.deepEqual(listParams, [demoId]);
});

test("keeps existing showtimes visible when refresh fails and reports failure when none exist", async () => {
  const demoId = "demo-last-tram";
  const existing = { id: 123, movieId: demoId, capacity: 80 };
  const fail = async () => { throw new Error("private database error"); };
  query.mock.mockImplementationOnce(fail);
  query.mock.mockImplementationOnce(async () => ({ rows: [existing] }), query.mock.callCount() + 1);
  assert.deepEqual(await movies.listScreenings(demoId), [existing]);

  query.mock.mockImplementationOnce(fail);
  await assert.rejects(movies.listScreenings(demoId), { message: "Demo screening schedule is unavailable" });
});
