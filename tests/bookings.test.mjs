import assert from "node:assert/strict";
import { test } from "node:test";
import { createBooking, getBookingScreening, listUserTickets } from "../src/lib/bookings.ts";
import { bookingTotal, formatUsd, isSeatSelection, SEAT_CAPACITY, SEAT_NUMBERS, SEAT_ROWS, toggleSeat } from "../src/lib/seats.ts";

const allSeats = SEAT_ROWS.flatMap((row) => SEAT_NUMBERS.map((number) => row + number));

function bookingFixture(overrides = {}) {
  const screening = {
    capacity: SEAT_CAPACITY, unitPriceCents: 1255, bookedSeats: [], expired: false,
    ...overrides.screening,
  };
  const calls = [];
  const db = {
    async connect() {
      calls.push(["connect"]);
      return {
        async query(sql, args) {
          calls.push([sql, args]);
          if (sql.startsWith("SELECT id")) return { rowCount: overrides.missing ? 0 : 1 };
          if (sql.startsWith("SELECT capacity")) return { rows: [screening] };
          if (sql.startsWith("INSERT INTO public.bookings ")) return { rows: overrides.startsBeforeInsert ? [] : [{ id: 7 }] };
          if (sql.startsWith("INSERT INTO public.booking_seats") && overrides.seatError) throw overrides.seatError;
          if (sql === "ROLLBACK" && overrides.rollbackError) throw overrides.rollbackError;
          assert.match(sql, /^(BEGIN ISOLATION LEVEL READ COMMITTED|COMMIT|ROLLBACK|INSERT INTO public\.booking_seats)/);
          return { rows: [] };
        },
        release(discard) { calls.push(["release", discard]); },
      };
    },
    async query(sql, args) {
      calls.push([sql, args]);
      assert.match(sql, /FROM public\.screenings s JOIN public\.movies/);
      return { rows: [{ ...screening, bookedSeats: ["A1"] }] };
    },
  };
  return { db, calls };
}

test("seat toggling selects and deselects available seats and ignores booked seats", () => {
  const booked = new Set(["B2"]);
  assert.deepEqual(toggleSeat([], "A10", booked), ["A10"]);
  assert.deepEqual(toggleSeat(["A10"], "H1", booked), ["A10", "H1"]);
  assert.deepEqual(toggleSeat(["A10", "H1"], "A10", booked), ["H1"]);
  assert.deepEqual(toggleSeat(["A10"], "B2", booked), ["A10"]);
  assert.deepEqual(toggleSeat([], "I1", booked), []);
});

test("seat validation accepts the entire 80-seat map and rejects out-of-layout or oversized selections", () => {
  assert.equal(allSeats.length, 80);
  assert.ok(isSeatSelection(allSeats));
  for (const seats of [[], ["I1"], ["A0"], ["A11"], ["A01"], ["A1\n"], ["h10"], [1], Array(1), [...allSeats, "A1"]]) {
    assert.equal(isSeatSelection(seats), false);
  }
});

test("prices multiply in integer USD cents and format consistently", () => {
  assert.equal(bookingTotal(1255, 3), 3765);
  assert.equal(formatUsd(3765), "$37.65");
  assert.equal(formatUsd(bookingTotal(1255, 0)), "$0.00");
  assert.equal(bookingTotal(2_147_483_647, 80), 171_798_691_760);
});

test("an unauthenticated request cannot acquire a database connection", async () => {
  const { db, calls } = bookingFixture();
  assert.deepEqual(await createBooking(db, undefined, 1, ["A1"]), { status: "unauthenticated" });
  assert.deepEqual(calls, []);
});

test("duplicate seats and invalid PostgreSQL screening IDs are rejected before opening a transaction", async () => {
  const { db, calls } = bookingFixture();
  assert.deepEqual(await createBooking(db, "viewer", 1, ["A1", "A1"]), { status: "invalid" });
  for (const id of [0, -1, 1.1, 2_147_483_648, "1", null]) {
    assert.deepEqual(await createBooking(db, "viewer", id, ["A1"]), { status: "invalid" });
  }
  assert.deepEqual(calls, []);
});

test("server price and viewer are used, all seats are written, and commit follows seat insertion", async () => {
  const { db, calls } = bookingFixture();
  assert.deepEqual(await createBooking(db, "viewer", 42, ["A1", "H10"]), {
    status: "success", bookingId: 7, seats: ["A1", "H10"], totalCents: 2510,
  });
  assert.equal(calls[1][0], "BEGIN ISOLATION LEVEL READ COMMITTED");
  assert.match(calls[2][0], /FOR UPDATE/);
  assert.deepEqual(calls[2][1], [42]);
  assert.match(calls[3][0], /clock_timestamp\(\)/);
  assert.match(calls[4][0], /SELECT \$1, id, ticket_price_cents/);
  assert.deepEqual(calls[4][1], ["viewer", 42]);
  assert.deepEqual(calls[5][1], [7, 42, ["A1", "H10"]]);
  assert.deepEqual(calls.slice(-2), [["COMMIT", undefined], ["release", false]]);
});

test("booking the last free seat succeeds while requests for a full screening are sold out", async () => {
  const occupied = allSeats.slice(0, -1);
  const available = bookingFixture({ screening: { bookedSeats: occupied } });
  assert.equal((await createBooking(available.db, "viewer", 1, ["H10"])).status, "success");
  const full = bookingFixture({ screening: { bookedSeats: allSeats } });
  assert.deepEqual(await createBooking(full.db, "viewer", 1, ["H10"]), { status: "sold-out", bookedSeats: allSeats });
  assert.ok(!full.calls.some(([sql]) => sql.startsWith("INSERT")));
  assert.deepEqual(full.calls.slice(-2), [["ROLLBACK", undefined], ["release", false]]);
});

test("requests above remaining capacity or containing an occupied seat refresh the map without writing", async () => {
  for (const bookedSeats of [allSeats.slice(0, -1), ["A1"]]) {
    const { db, calls } = bookingFixture({ screening: { bookedSeats } });
    assert.deepEqual(await createBooking(db, "viewer", 1, ["A1", "H10"]), { status: "conflict", bookedSeats });
    assert.ok(!calls.some(([sql]) => sql.startsWith("INSERT")));
    assert.deepEqual(calls.slice(-2), [["ROLLBACK", undefined], ["release", false]]);
  }
});

test("with a simulated row lock, competing requests see the committed seat and only one booking commits", { timeout: 3_000 }, async () => {
  const firstSeatWrite = Promise.withResolvers();
  const secondLock = Promise.withResolvers();
  const firstCommit = Promise.withResolvers();
  const committedSeats = [];
  const bookingWrites = [];
  let connections = 0;
  const db = {
    async connect() {
      const connection = ++connections;
      let pendingSeats = [];
      return {
        async query(sql, args) {
          if (sql.startsWith("SELECT id")) {
            assert.match(sql, /FOR UPDATE/);
            if (connection === 2) {
              secondLock.resolve();
              await firstCommit.promise;
            }
            return { rowCount: 1 };
          }
          if (sql.startsWith("SELECT capacity")) {
            return { rows: [{ capacity: SEAT_CAPACITY, unitPriceCents: 1200, expired: false, bookedSeats: [...committedSeats] }] };
          }
          if (sql.startsWith("INSERT INTO public.bookings ")) {
            bookingWrites.push(args);
            return { rows: [{ id: connection }] };
          }
          if (sql.startsWith("INSERT INTO public.booking_seats")) {
            pendingSeats = args[2];
            firstSeatWrite.resolve();
            await secondLock.promise;
          } else if (sql === "COMMIT") {
            committedSeats.push(...pendingSeats);
            firstCommit.resolve();
          } else {
            assert.match(sql, /^(BEGIN ISOLATION LEVEL READ COMMITTED|ROLLBACK)$/);
          }
          return { rows: [] };
        },
        release() {},
      };
    },
  };

  const first = createBooking(db, "alice", 1, ["A1"]);
  await firstSeatWrite.promise;
  const second = createBooking(db, "bob", 1, ["A1"]);
  assert.deepEqual(await Promise.all([first, second]), [
    { status: "success", bookingId: 1, seats: ["A1"], totalCents: 1200 },
    { status: "conflict", bookedSeats: ["A1"] },
  ]);
  assert.deepEqual(bookingWrites, [["alice", 1]]);
  assert.deepEqual(committedSeats, ["A1"]);
});

test("rejects an absent or expired screening, including expiry between availability and insertion", async () => {
  for (const [options, status] of [
    [{ missing: true }, "not-found"],
    [{ screening: { expired: true } }, "expired"],
    [{ startsBeforeInsert: true }, "expired"],
  ]) {
    const { db, calls } = bookingFixture(options);
    assert.deepEqual(await createBooking(db, "viewer", 1, ["A1"]), { status });
    assert.ok(!calls.some(([sql]) => sql.startsWith("INSERT INTO public.booking_seats")));
    assert.deepEqual(calls.slice(-2), [["ROLLBACK", undefined], ["release", false]]);
  }
});

test("a simulated seat uniqueness violation rolls back the checkout before refreshing the map", async () => {
  const { db, calls } = bookingFixture({
    seatError: { code: "23505", constraint: "booking_seats_screening_label_key" },
  });
  assert.deepEqual(await createBooking(db, "viewer", 1, ["A1", "A2"]), { status: "conflict", bookedSeats: ["A1"] });
  assert.ok(!calls.some(([sql]) => sql === "COMMIT"));
  assert.deepEqual(calls.slice(-3, -1), [["ROLLBACK", undefined], ["release", false]]);
  assert.deepEqual(calls.at(-1)[1], [1]);
});

test("an unexpected seat write failure rolls back without leaking the database error", async () => {
  const { db, calls } = bookingFixture({ seatError: new Error("private failure") });
  assert.deepEqual(await createBooking(db, "viewer", 1, ["A1"]), { status: "error" });
  assert.deepEqual(calls.slice(-2), [["ROLLBACK", undefined], ["release", false]]);
});

test("a failed rollback discards the connection", async () => {
  const { db, calls } = bookingFixture({
    seatError: new Error("write failure"), rollbackError: new Error("rollback failure"),
  });
  assert.deepEqual(await createBooking(db, "viewer", 1, ["A1"]), { status: "error" });
  assert.deepEqual(calls.slice(-2), [["ROLLBACK", undefined], ["release", true]]);
});

test("screening availability is scoped by screening ID and contains no viewer data", async () => {
  const { db, calls } = bookingFixture();
  assert.deepEqual((await getBookingScreening(db, 5)).bookedSeats, ["A1"]);
  assert.match(calls[0][0], /WHERE screening_id = s\.id/);
  assert.match(calls[0][0], /WHERE s\.id = \$1/);
  assert.doesNotMatch(calls[0][0], /user_id/);
  assert.deepEqual(calls[0][1], [5]);
});

test("ticket reads bind one viewer per query and use the recorded unit price", async () => {
  const viewers = new Map([
    ["alice", [{ id: 7, seats: ["A1", "A2"], totalCents: 2510 }]],
    ["bob", [{ id: 8, seats: ["H10"], totalCents: null }]],
  ]);
  const db = {
    async query(sql, [viewer, ...others]) {
      assert.match(sql, /WHERE b\.user_id = \$1/);
      assert.match(sql, /b\.unit_price_cents/);
      assert.doesNotMatch(sql, /ticket_price_cents/);
      assert.deepEqual(others, []);
      return { rows: viewers.get(viewer) ?? [] };
    },
  };
  assert.deepEqual(await listUserTickets(db, "alice"), viewers.get("alice"));
  assert.deepEqual(await listUserTickets(db, "bob"), viewers.get("bob"));
  assert.deepEqual(await listUserTickets(db, "' OR TRUE --"), []);
});
