import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { after, before, test } from "node:test";
import { getAuthTables } from "better-auth/db";
import pg from "pg";
import { SEAT_NUMBERS, SEAT_ROWS } from "../src/lib/seats.ts";

const upcoming = new Date("2032-06-04T17:15:00Z");
const demoMovieId = "demo-last-tram";
const demoPosterPath = "/images/movies/demo-last-tram.webp";
const demoScreenings = [];
let demoInserts = 0;
const screeningReads = new Set();
const unavailable = new Error("private database error sentinel");
const authSecret = "cineentry-http-test-secret-for-local-fixtures-only";
const ticketReads = [];
const availabilityReads = [];
const revokedTokens = new Set();
const sessionReads = [];
const sessionUpdates = [];
// Supply schema metadata for Better Auth's own runtime validation without a live database.
const authColumns = Object.values(getAuthTables({})).flatMap(({ modelName, fields }) =>
  ["id", ...Object.keys(fields)].map((column) => ({
    schema: "public", table: modelName, column, dataType: "text",
  })),
);

let app;
let server;
let origin;
let waitForScreenings;
let waitForTickets;
let loadCatalog = async () => ({ rows: [] });

before(async () => {
  // Use a stub pool for all queries and a local-only URL if the stub is bypassed.
  process.env.DATABASE_URL = "postgresql://test@127.0.0.1:1/test";
  process.env.BETTER_AUTH_SECRET = authSecret;
  process.env.BETTER_AUTH_URL = "http://localhost:3000";
  process.env.NODE_ENV = "production";

  pg.Pool.prototype.query = async (sql, [id, second, third] = []) => {
    if (sql.includes("LEFT JOIN public.screenings")) {
      assert.ok(id.includes(demoMovieId));
      const upcoming = demoScreenings.filter(({ startsAt }) => startsAt > new Date(second) && startsAt < new Date(third));
      return { rows: upcoming.length ? upcoming : [{ movieId: demoMovieId, startsAt: null }] };
    }
    if (sql.startsWith("INSERT INTO public.screenings")) {
      demoInserts++;
      assert.deepEqual(id, Array(7).fill(demoMovieId));
      assert.equal(third, 80);
      demoScreenings.push(...second.map((startsAt, index) => ({
        id: 100 + index, movieId: demoMovieId, startsAt: new Date(startsAt), capacity: third,
      })));
      return { rows: [] };
    }
    if (sql.includes("FROM public.bookings b")) {
      assert.match(sql, /WHERE b\.user_id = \$1/);
      ticketReads.push(id);
      if (id === "tickets-error") throw unavailable;
      if (id === "bob") await waitForTickets;
      assert.ok(["alice", "bob", "empty-viewer"].includes(id));
      const tickets = {
        alice: [{ id: 71, title: "Alice Screening", startsAt: upcoming, seats: ["A1", "A2"], totalCents: 2400 }],
        bob: [{ id: 82, title: "Bob Screening", startsAt: upcoming, seats: ["B1"], totalCents: null }],
        "empty-viewer": [],
      };
      return { rows: tickets[id] };
    }
    if (sql.includes("FROM public.booking_seats")) {
      availabilityReads.push(id);
      if (id === 4) throw unavailable;
      return {
        rows: [1, 2, 3, 5].includes(id) ? [{
          movieId: "details", title: "The Last Tram Home", posterPath: id === 5 ? demoPosterPath : null, startsAt: upcoming,
          capacity: 80, unitPriceCents: 1200, expired: id === 3,
          bookedSeats: id === 2 ? SEAT_ROWS.flatMap((row) => SEAT_NUMBERS.map((number) => row + number)) : ["A1", "H10"],
        }] : [],
      };
    }
    if (sql.includes("FROM public.movies")) {
      if (sql.includes("ORDER BY title, id")) return loadCatalog();
      if (id === "missing") return { rows: [] };
      if (id === "movie-error") throw unavailable;
      return {
        rows: [{
          id,
          title: "The Last Tram Home",
          category: "Drama",
          durationMinutes: 94,
          description: "One last stop before dawn.",
          posterPath: id === "with-poster" ? demoPosterPath : null,
        }],
      };
    }
    assert.match(sql, /FROM public\.screenings/);
    screeningReads.add(id);
    if (id === demoMovieId) return { rows: demoScreenings };
    if (id === "screenings-error") throw unavailable;
    if (id === "empty") return { rows: [] };
    if (id === "loading") await waitForScreenings;
    return { rows: [
      { id: 1, movieId: id, startsAt: upcoming, capacity: 40 },
      { id: 2, movieId: id, startsAt: new Date("2032-06-05T19:00:00Z"), capacity: 40 },
    ] };
  };
  pg.Pool.prototype.connect = async () => ({
    async query(sql, [key] = []) {
      if (sql.includes("pg_catalog.current_schemas")) return { rows: [{ schemas: ["public"] }] };
      if (sql.includes("FROM pg_catalog.pg_attribute")) return { rows: authColumns };
      if (sql.startsWith('delete from "session"')) {
        revokedTokens.add(key);
        return { command: "DELETE", rowCount: 1, rows: [] };
      }
      if (sql.includes('from "account"')) return { rows: [] };
      const now = new Date();
      if (sql.startsWith('update "session"')) {
        sessionUpdates.push(sql);
        return {
          command: "UPDATE", rowCount: 1, rows: [{
            id: "fixture-refresh-viewer", userId: "refresh-viewer", token: "fixture-refresh-viewer",
            createdAt: now, updatedAt: now, expiresAt: new Date(now.getTime() + 7 * 86_400_000),
          }],
        };
      }
      if (sql.includes('from "session"')) {
        sessionReads.push(key);
        if (revokedTokens.has(key)) return { rows: [] };
        const userId = key.replace(/^fixture-/, "");
        if (userId === "session-error") throw unavailable;
        assert.ok(["alice", "bob", "empty-viewer", "logout-viewer", "tickets-error", "refresh-viewer"].includes(userId));
        return {
          rows: [{
            id: key, userId, token: key, createdAt: now, updatedAt: now,
            expiresAt: new Date(now.getTime() + (userId === "refresh-viewer" ? 5 : 7) * 86_400_000),
          }],
        };
      }
      assert.match(sql, /from "user"/);
      const name = key === "alice" ? "Alice Example" : key;
      return { rows: [{ id: key, name, email: `${key}@example.test`, emailVerified: true, createdAt: now, updatedAt: now }] };
    },
    release() {},
  });

  const { default: next } = await import("next");
  app = next({ dev: false });
  await app.prepare();
  server = createServer(app.getRequestHandler());
  await new Promise((resolve, reject) => {
    server.once("error", reject).listen(0, "127.0.0.1", resolve);
  });
  origin = "http://127.0.0.1:" + server.address().port;
});

after(async () => {
  if (server?.listening) await new Promise((resolve) => server.close(resolve));
  await app?.close();
});

function moviePage(id, headers) {
  return fetch(origin + "/movie/" + id, { headers, signal: AbortSignal.timeout(8000) });
}

function sessionCookie(userId) {
  const token = `fixture-${userId}`;
  const signature = createHmac("sha256", authSecret).update(token).digest("base64");
  return `better-auth.session_token=${encodeURIComponent(`${token}.${signature}`)}`;
}

function request(path, options) {
  return fetch(origin + path, { signal: AbortSignal.timeout(8000), ...options });
}

function markup(html) {
  return html.replace(/<script\b[^>]*>[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, "");
}

function navigation(html) {
  const match = markup(html).match(/<nav\b[^>]*aria-label="Main navigation"[^>]*>[\s\S]*?<\/nav>/);
  assert.ok(match, "header navigation exists");
  return match[0];
}

test("the home and auth pages render Framio branding", async () => {
  const home = markup(await (await request("/")).text());
  assert.match(home, /<title>Framio<\/title>/);
  assert.match(home, /<meta name="description" content="Book movie tickets online with Framio\."/);
  assert.match(home, /<header\b[^>]*>[\s\S]*?<span\b[^>]*>Framio<\/span>[\s\S]*?<\/header>/);
  assert.match(home, /<h1\b[^>]*>Framio<\/h1>/);

  const signIn = markup(await (await request("/sign-in")).text());
  assert.match(signIn, /Sign in to your Framio account/);

  const signUp = markup(await (await request("/sign-up")).text());
  assert.match(signUp, /Join Framio/);
  assert.match(signUp, /create your Framio account/);
});

test("the root layout preloads and serves the bundled Geist font", async () => {
  const page = await request("/");
  assert.equal(page.status, 200);
  const fontPath = page.headers.get("link")?.match(/<([^>]+)>;\s*rel=preload;\s*as="font"/)?.[1];
  assert.match(fontPath, /^\/_next\/static\/media\/[^/]+\.woff2$/);
  await page.text();

  const response = await request(fontPath);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "font/woff2");
  const source = await readFile(new URL("../src/fonts/Geist-Variable.woff2", import.meta.url));
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), source);
});

test("audited routes expose one main landmark and a shared keyboard skip target", async () => {
  for (const [path, headers] of [
    ["/"], ["/movie/details"], ["/screening/1/book"],
    ["/my-tickets", { cookie: sessionCookie("alice") }], ["/sign-in"], ["/sign-up"],
  ]) {
    const html = markup(await (await request(path, { headers })).text());
    assert.equal((html.match(/<main\b/g) ?? []).length, 1, path);
    assert.match(html, /href="#main-content"[^>]*>Skip to main content<\/a>/, path);
    assert.match(html, /id="main-content"[^>]*tabindex="-1"/i, path);
    assert.match(html, /<header\b[^>]*>[\s\S]*?<nav\b[^>]*aria-label="Main navigation"/, path);
    if (path === "/sign-in") {
      assert.doesNotMatch(html, /forgot-password|Forgot password/);
      assert.match(html, /aria-label="Show password"[^>]*aria-controls="password"/);
      assert.match(html, /aria-labelledby="remember-me-label"/);
    }
  }
});

test("catalog streams a loading status, distinguishes an empty catalog from an error, and can recover", async () => {
  const gate = Promise.withResolvers();
  loadCatalog = () => gate.promise;
  try {
    const loading = await request("/", { headers: { "Accept-Encoding": "identity" } });
    gate.resolve({ rows: [] });
    const empty = markup(await loading.text());
    assert.equal(loading.status, 200);
    assert.match(empty, /role="status"[^>]*>\s*<p[^>]*>Loading movies/);
    assert.match(empty, /No movies are listed yet/);
    assert.doesNotMatch(empty, /temporarily unavailable/);

    loadCatalog = async () => { throw unavailable; };
    const failed = markup(await (await request("/")).text());
    assert.match(failed, /The movie catalog is temporarily unavailable/);
    assert.match(failed, /<button\b[^>]*>Try again<\/button>/);
    assert.doesNotMatch(failed, /private database error sentinel|No movies are listed yet/);

    loadCatalog = async () => ({ rows: [{
      id: "movie-after-retry", title: "A New Showtime", category: "Drama", durationMinutes: 90,
      description: "A catalog fixture.", posterPath: null,
    }] });
    const recovered = markup(await (await request("/")).text());
    assert.match(recovered, /A New Showtime/);
    assert.match(recovered, /href="\/movie\/movie-after-retry"/);
    assert.doesNotMatch(recovered, /temporarily unavailable|No movies are listed yet/);
  } finally {
    gate.resolve({ rows: [] });
    loadCatalog = async () => ({ rows: [] });
  }
});

test("header renders the guest control or the avatar from the verified session", async () => {
  const guest = navigation(await (await moviePage("details")).text());
  assert.match(guest, /href="\/sign-in"[^>]*>[\s\S]*?Sign In/);
  assert.doesNotMatch(guest, /Open user menu|My Tickets/);

  const response = await moviePage("details", { cookie: sessionCookie("alice") });
  const html = await response.text();
  const account = navigation(html);
  assert.match(account, /aria-label="Open user menu"/);
  assert.match(account, /aria-haspopup="menu"/);
  assert.match(account, /aria-expanded="false"/);
  assert.match(account, />AE<\/span>/);
  assert.doesNotMatch(account, /Sign In|My Tickets|\/my-tickets/);
  assert.ok(html.includes("Alice Example"));
  assert.ok(html.includes("alice@example.test"));
  assert.ok(!html.includes("fixture-alice"));

  const signUp = await request("/sign-up", { headers: { cookie: sessionCookie("alice") } });
  assert.match(navigation(await signUp.text()), /Open user menu/);
});

test("session lookup failures keep account controls distinct from guest controls", async () => {
  const headers = { cookie: sessionCookie("session-error") };
  const response = await request("/my-tickets", { redirect: "manual", headers });
  assert.equal(response.status, 200);
  const html = await response.text();
  const nav = navigation(html);
  assert.match(nav, /role="status"[^>]*>Account unavailable/);
  assert.doesNotMatch(nav, /Sign In|Open user menu/);
  assert.match(markup(html), /Your account is temporarily unavailable/);
  assert.doesNotMatch(html, /private database error sentinel/);
  assert.ok(!ticketReads.includes("session-error"));

  const booking = markup(await (await request("/screening/1/book", { headers })).text());
  assert.match(booking, /verify your account/);
  assert.doesNotMatch(booking, /Sign in to book|private database error sentinel/);
});

test("rendering a refreshable session leaves it untouched and the auth endpoint renews its browser cookie", async () => {
  const cookie = sessionCookie("refresh-viewer");
  const render = await request("/", { headers: { cookie } });
  assert.match(navigation(await render.text()), /Open user menu/);
  assert.equal(sessionUpdates.length, 0);

  const refresh = await request("/api/auth/get-session", {
    method: "POST",
    body: "{}",
    headers: { cookie, origin: "http://localhost:3000", "content-type": "application/json" },
  });
  assert.equal(refresh.status, 200);
  assert.equal((await refresh.json()).user.id, "refresh-viewer");
  assert.equal(sessionUpdates.length, 1);
  assert.ok(refresh.headers.getSetCookie().some((value) => /^better-auth\.session_token=.+;.*Max-Age=604800/i.test(value)));
});

test("auth pages preserve an allowed return path and discard external or ambiguous destinations", async () => {
  const returnTo = encodeURIComponent("/screening/42/book");
  for (const [page, otherPage] of [["sign-in", "sign-up"], ["sign-up", "sign-in"]]) {
    const validHtml = markup(await (await request(`/${page}?next=${returnTo}`)).text());
    assert.ok(validHtml.includes(`href="/${otherPage}?next=${returnTo}"`));
    for (const next of ["%2F%2Fexample.test", "%2Fscreening%2F2147483648%2Fbook", `${returnTo}&next=${returnTo}`]) {
      const invalidHtml = markup(await (await request(`/${page}?next=${next}`)).text());
      assert.ok(invalidHtml.includes(`href="/${otherPage}"`));
      assert.ok(!invalidHtml.includes(`href="/${otherPage}?next=`));
    }
  }
});

test("Better Auth logout rejects an untrusted request and a successful request clears and revokes the session", async () => {
  const cookie = sessionCookie("logout-viewer");
  const signOutRequest = (origin) => request("/api/auth/sign-out", {
    method: "POST", body: "{}",
    headers: { cookie, origin, "content-type": "application/json" },
  });
  const failed = await signOutRequest("http://untrusted.example");
  assert.equal(failed.status, 403);
  assert.equal(failed.headers.getSetCookie().length, 0);
  const stillSignedIn = navigation(await (await moviePage("details", { cookie })).text());
  assert.match(stillSignedIn, /Open user menu/);

  const success = await signOutRequest("http://localhost:3000");
  assert.equal(success.status, 200);
  assert.equal((await success.json()).success, true);
  assert.ok(success.headers.getSetCookie().some((value) => /^better-auth\.session_token=;.*Max-Age=0/i.test(value)));
  assert.ok(revokedTokens.has("fixture-logout-viewer"));
  const home = await request("/");
  assert.match(navigation(await home.text()), /Sign In/);
  const protectedPage = await request("/my-tickets", { redirect: "manual", headers: { cookie } });
  assert.equal(protectedPage.status, 307);
});

test("movie details show stored metadata, poster fallback, and ordered US English UTC times", async () => {
  const response = await moviePage("details", { "Accept-Language": "en;q=0.3, fr-FR;q=0.9" });
  const html = markup(await response.text());
  assert.equal(response.status, 200);
  assert.match(html, />The Last Tram Home<\/h1>/);
  assert.match(html, /One last stop before dawn\./);
  assert.match(html, />Drama<\/span>/);
  assert.match(html, /94 min/);
  assert.match(html, /Poster unavailable/);
  assert.match(html, /lang="en-US"/);
  assert.match(html, /Friday, June 4, 2032/);
  assert.match(html, /5:15 PM/);
  assert.match(html, /All times in UTC/);
  const times = [...html.matchAll(/<time\b[^>]*\bdatetime="([^"]+)"/gi)].map((match) => match[1]);
  assert.deepEqual(times, [upcoming.toISOString(), "2032-06-05T19:00:00.000Z"]);
  assert.deepEqual([...html.matchAll(/<a\b[^>]*href="(\/screening\/\d+\/book)"[^>]*>[\s\S]*?Select seats<\/a>/g)].map((match) => match[1]),
    ["/screening/1/book", "/screening/2/book"]);
});

test("catalog, movie details, and booking render a responsive, optimized local poster", async () => {
  loadCatalog = async () => ({ rows: [
    { id: demoMovieId, title: "The Last Tram Home", description: "A catalog fixture.", category: "Drama", durationMinutes: 94, posterPath: demoPosterPath },
    { id: "no-poster", title: "No Poster", description: "A catalog fixture.", category: "Drama", durationMinutes: 94, posterPath: null },
  ] });
  try {
    for (const path of ["/", "/movie/with-poster", "/screening/5/book"]) {
      const response = await request(path);
      assert.equal(response.status, 200, path);
      const html = markup(await response.text());
      const image = html.match(/<img\b[^>]*alt="Poster for The Last Tram Home"[^>]*>/)?.[0];
      assert.ok(image, path);
      assert.match(image, /sizes="[^"]+"/, path);
      assert.ok(image.includes("/_next/image?url=" + encodeURIComponent(demoPosterPath)), path);
      if (path === "/") assert.match(html, /Poster unavailable/);
    }
    const response = await request(`/_next/image?url=${encodeURIComponent(demoPosterPath)}&w=256&q=75`, {
      headers: { Accept: "image/webp" },
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "image/webp");
    await response.arrayBuffer();
    for (const path of ["/favicon.ico", `${demoPosterPath}?version=2`]) {
      const rejected = await request(`/_next/image?url=${encodeURIComponent(path)}&w=256&q=75`);
      assert.equal(rejected.status, 400);
      await rejected.text();
    }
  } finally {
    loadCatalog = async () => ({ rows: [] });
  }
});

test("a movie with no screenings renders its details and an empty state", async () => {
  const response = await moviePage("empty");
  const html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /The Last Tram Home/);
  assert.match(html, /No upcoming screenings/);
  assert.doesNotMatch(html, /Select seats/);
});

test("a missing movie returns an HTTP 404 and never reads screenings", async () => {
  const response = await moviePage("missing");
  assert.equal(response.status, 404);
  // Next 15 can deliver the segment's fallback in the embedded RSC payload.
  const html = await response.text();
  assert.ok(html.includes("Movie not found"));
  assert.ok(html.includes("Framio catalog"));
  assert.ok(!screeningReads.has("missing"));
});

test("database errors never expose internal details or masquerade as an empty catalog", async () => {
  const movieError = await (await moviePage("movie-error")).text();
  assert.match(movieError, /Movie details are temporarily unavailable/);
  assert.match(markup(movieError), /<button\b[^>]*>Try again<\/button>/);
  assert.doesNotMatch(movieError, /private database error sentinel/);
  assert.doesNotMatch(markup(movieError), /Movie not found/);
  const screeningError = await (await moviePage("screenings-error")).text();
  assert.match(screeningError, /The Last Tram Home/);
  assert.match(screeningError, /Screenings are temporarily unavailable/);
  assert.doesNotMatch(screeningError, /private database error sentinel/);
  assert.doesNotMatch(markup(screeningError), /No upcoming screenings/);
});

test("streams an accessible loading state while screenings are pending", async () => {
  const { promise, resolve } = Promise.withResolvers();
  waitForScreenings = promise;
  try {
    const response = await moviePage("loading", { "Accept-Encoding": "identity" });
    assert.equal(response.status, 200);
    resolve();
    const html = await response.text();
    assert.match(html, /role="status"[^>]*>[\s\S]*?Loading screenings/);
    assert.match(html, /Select seats/);
  } finally {
    resolve();
  }
});

test("the booking route renders live fixture availability and an accessible 80-seat map", async () => {
  const response = await request("/screening/1/book");
  assert.equal(response.status, 200);
  const html = markup(await response.text());
  assert.match(html, /Choose your seats/);
  assert.match(html, /The Last Tram Home/);
  assert.match(html, /Poster unavailable/);
  assert.match(html, /5:15 PM.*UTC/);
  assert.match(html, /78 available/);
  assert.match(html, /\$12\.00/);
  assert.match(html, /No seats selected/);
  assert.match(html, /Sign in to book/);
  const seats = [...html.matchAll(/<button\b[^>]*aria-label="Seat [^"]*"[^>]*>/g)].map(([tag]) => tag);
  assert.equal(seats.length, 80);
  assert.equal(seats.filter((tag) => /\sdisabled(?:=|\s|>)/.test(tag)).length, 2);
  assert.ok(seats.some((tag) => /aria-label="Seat A1, booked"/.test(tag) && /disabled/.test(tag)));
  assert.ok(seats.some((tag) => /aria-label="Seat H10, booked"/.test(tag) && /disabled/.test(tag)));
  assert.ok(seats.some((tag) => /aria-label="Seat A2"/.test(tag) && /aria-pressed="false"/.test(tag)));
});

test("malformed screening IDs never hit the pool and missing screenings return 404", async () => {
  const reads = availabilityReads.length;
  assert.equal((await request("/screening/2147483648/book")).status, 404);
  assert.equal(availabilityReads.length, reads);
  const missing = await request("/screening/404/book");
  assert.equal(missing.status, 404);
  assert.match(await missing.text(), /Screening not found/);
  assert.equal(availabilityReads.at(-1), 404);
});

test("sold-out and expired screenings offer other showtimes instead of prompting seat selection", async () => {
  for (const [id, message] of [[2, /No seats are available/], [3, /Booking is closed/]]) {
    const response = await request(`/screening/${id}/book`);
    assert.equal(response.status, 200);
    const html = markup(await response.text());
    assert.match(html, message);
    assert.match(html, /href="\/movie\/details"[^>]*>Find another showtime<\/a>/);
    assert.doesNotMatch(html, /No seats selected|Sign in to book|>Book seats</);
    const seats = html.match(/<button\b[^>]*aria-label="Seat [^"]*"[^>]*>/g);
    assert.equal(seats.length, 80);
    assert.ok(seats.every((seat) => /\sdisabled(?:=|\s|>)/.test(seat)));
  }
});

test("seat-map and ticket read failures show a safe retry and do not masquerade as empty states", async () => {
  const booking = markup(await (await request("/screening/4/book")).text());
  assert.match(booking, /Seat availability is temporarily unavailable/);
  assert.match(booking, /<button\b[^>]*>Try again<\/button>/);
  assert.doesNotMatch(booking, /private database error sentinel|No seats are available/);

  const tickets = markup(await (await request("/my-tickets", { headers: { cookie: sessionCookie("tickets-error") } })).text());
  assert.match(tickets, /Tickets are temporarily unavailable/);
  assert.match(tickets, /<button\b[^>]*>Try again<\/button>/);
  assert.doesNotMatch(tickets, /private database error sentinel|No tickets yet/);
});

test("My Tickets streams a loading status only after checking the session", async () => {
  const gate = Promise.withResolvers();
  waitForTickets = gate.promise;
  try {
    const response = await request("/my-tickets", {
      headers: { cookie: sessionCookie("bob"), "Accept-Encoding": "identity" },
    });
    gate.resolve();
    const html = markup(await response.text());
    assert.equal(response.status, 200);
    assert.match(html, /role="status"[^>]*>\s*<p[^>]*>Loading tickets/);
    assert.match(html, /Bob Screening/);
    assert.doesNotMatch(html, /Alice Screening/);
  } finally {
    gate.resolve();
    waitForTickets = undefined;
  }
});

test("My Tickets redirects a guest or invalid session without querying tickets", async () => {
  const reads = ticketReads.length;
  for (const cookie of ["", "better-auth.session_token=forged.invalid"]) {
    const response = await request("/my-tickets?userId=alice", { redirect: "manual", headers: { cookie } });
    assert.equal(response.status, 307);
    assert.equal(response.headers.get("location"), "/sign-in?next=%2Fmy-tickets");
  }
  assert.equal(ticketReads.length, reads);
});

test("My Tickets uses the Better Auth viewer and ignores another requested user", async () => {
  const readsBefore = sessionReads.length;
  const alice = await request("/my-tickets?userId=bob", { headers: { cookie: sessionCookie("alice") } });
  assert.equal(alice.status, 200);
  const aliceHtml = markup(await alice.text());
  assert.deepEqual(sessionReads.slice(readsBefore), ["fixture-alice"]);
  assert.match(aliceHtml, /Alice Screening/);
  assert.match(aliceHtml, /Booking #71/);
  assert.match(aliceHtml, /A1, A2/);
  assert.match(aliceHtml, /\$24\.00/);
  assert.doesNotMatch(aliceHtml, /Bob Screening/);

  const bob = await request("/my-tickets?userId=alice", { headers: { cookie: sessionCookie("bob") } });
  assert.equal(bob.status, 200);
  const bobHtml = markup(await bob.text());
  assert.match(bobHtml, /Bob Screening/);
  assert.match(bobHtml, /Unavailable/);
  assert.doesNotMatch(bobHtml, /Alice Screening/);

  const empty = await request("/my-tickets", { headers: { cookie: sessionCookie("empty-viewer") } });
  assert.equal(empty.status, 200);
  assert.match(markup(await empty.text()), /No tickets yet/);
  assert.deepEqual(ticketReads.slice(-3), ["alice", "bob", "empty-viewer"]);
});

test("a seeded movie's page lists newly generated screening IDs and reuses them on reload", async ({ mock }) => {
  // Use the fake clock after Next has loaded its UTC date formatter with the native Date.
  mock.timers.enable({ apis: ["Date"], now: new Date("2032-06-03T17:30:00Z") });
  const original = await moviePage(demoMovieId);
  assert.equal(original.status, 200);
  const html = markup(await original.text());
  const showtimes = (page) => [...page.matchAll(/href="(\/screening\/\d+\/book)"/g)].map((match) => match[1]);
  const links = Array.from({ length: 7 }, (_, index) => `/screening/${100 + index}/book`);
  assert.deepEqual(showtimes(html), links);
  assert.equal(demoInserts, 1);

  const reload = await moviePage(demoMovieId);
  assert.equal(reload.status, 200);
  assert.deepEqual(showtimes(markup(await reload.text())), links);
  assert.equal(demoInserts, 1);
});
