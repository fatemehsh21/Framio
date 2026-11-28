import type { Pool, PoolClient } from "pg";
import { bookingTotal, isScreeningId, isSeatSelection } from "./seats.ts";

type Availability = {
  capacity: number;
  unitPriceCents: number;
  expired: boolean;
  bookedSeats: string[];
};

export type BookingScreening = Availability & {
  movieId: string;
  title: string;
  posterPath: string | null;
  startsAt: Date;
};

export type BookingResult =
  | { status: "success"; bookingId: number; seats: string[]; totalCents: number }
  | { status: "conflict" | "sold-out"; bookedSeats: string[] }
  | { status: "unauthenticated" | "invalid" | "not-found" | "expired" | "error" };

export type Ticket = {
  id: number;
  title: string;
  startsAt: Date;
  seats: string[];
  totalCents: number | null;
};

type Queryable = Pick<Pool, "query">;

const bookedSeatsSql = `ARRAY(SELECT seat_label FROM public.booking_seats
  WHERE screening_id = s.id ORDER BY left(seat_label, 1), length(seat_label), seat_label)`;

export async function getBookingScreening(db: Queryable, id: number) {
  const { rows } = await db.query<BookingScreening>(
    `SELECT s.movie_id AS "movieId", m.title, m.poster_path AS "posterPath", s.starts_at AS "startsAt",
       s.capacity, s.ticket_price_cents AS "unitPriceCents", s.starts_at <= clock_timestamp() AS expired,
       ${bookedSeatsSql} AS "bookedSeats"
     FROM public.screenings s JOIN public.movies m ON m.id = s.movie_id WHERE s.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function listUserTickets(db: Queryable, userId: string) {
  const { rows } = await db.query<Ticket>(
    `SELECT b.id, m.title, s.starts_at AS "startsAt", seats.labels AS seats,
       (b.unit_price_cents::bigint * cardinality(seats.labels))::double precision AS "totalCents"
     FROM public.bookings b
     JOIN public.screenings s ON s.id = b.screening_id
     JOIN public.movies m ON m.id = s.movie_id
     CROSS JOIN LATERAL (
       SELECT ARRAY(SELECT seat_label FROM public.booking_seats WHERE booking_id = b.id
         ORDER BY left(seat_label, 1), length(seat_label), seat_label) AS labels
     ) seats
     WHERE b.user_id = $1
     ORDER BY b.booked_at DESC, b.id DESC`,
    [userId],
  );
  return rows;
}

async function writeBooking(
  client: PoolClient,
  userId: string,
  screeningId: number,
  seats: string[],
): Promise<BookingResult> {
  const lock = await client.query("SELECT id FROM public.screenings WHERE id = $1 FOR UPDATE", [screeningId]);
  if (!lock.rowCount) return { status: "not-found" };

  // Read after acquiring the lock so this statement sees the latest committed seats
  // and checks the screening time after any wait for the previous booking.
  const { rows: [screening] } = await client.query<Availability>(
    `SELECT capacity, ticket_price_cents AS "unitPriceCents", starts_at <= clock_timestamp() AS expired,
       ${bookedSeatsSql} AS "bookedSeats"
     FROM public.screenings s WHERE id = $1`,
    [screeningId],
  );
  if (screening.expired) return { status: "expired" };
  const { bookedSeats, capacity, unitPriceCents } = screening;
  if (bookedSeats.length >= capacity) return { status: "sold-out", bookedSeats };
  if (seats.length > capacity - bookedSeats.length || seats.some((seat) => bookedSeats.includes(seat))) {
    return { status: "conflict", bookedSeats };
  }

  const { rows: [booking] } = await client.query<{ id: number }>(
    `INSERT INTO public.bookings (user_id, screening_id, unit_price_cents)
     SELECT $1, id, ticket_price_cents FROM public.screenings
     WHERE id = $2 AND starts_at > clock_timestamp()
     RETURNING id`,
    [userId, screeningId],
  );
  if (!booking) return { status: "expired" };
  await client.query(
    `INSERT INTO public.booking_seats (booking_id, screening_id, seat_label)
     SELECT $1, $2, seat_label FROM unnest($3::text[]) AS seats(seat_label)`,
    [booking.id, screeningId, seats],
  );
  return { status: "success", bookingId: booking.id, seats, totalCents: bookingTotal(unitPriceCents, seats.length) };
}

export async function createBooking(
  db: Pick<Pool, "connect" | "query">,
  userId: string | undefined,
  screeningId: unknown,
  seats: unknown,
): Promise<BookingResult> {
  if (!userId) return { status: "unauthenticated" };
  if (!isScreeningId(screeningId) || !isSeatSelection(seats)) return { status: "invalid" };

  try {
    const client = await db.connect();
    let discardClient = false;
    try {
      await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");
      const result = await writeBooking(client, userId, screeningId, seats);
      await client.query(result.status === "success" ? "COMMIT" : "ROLLBACK");
      return result;
    } catch (error) {
      try {
        await client.query("ROLLBACK");
      } catch {
        discardClient = true;
        throw new Error("Booking rollback failed");
      }
      throw error;
    } finally {
      client.release(discardClient);
    }
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "23505" &&
      "constraint" in error && error.constraint === "booking_seats_screening_label_key") {
      const screening = await getBookingScreening(db, screeningId).catch(() => null);
      if (screening) {
        const { bookedSeats, capacity } = screening;
        return { status: bookedSeats.length >= capacity ? "sold-out" : "conflict", bookedSeats };
      }
    }
    return { status: "error" };
  }
}
