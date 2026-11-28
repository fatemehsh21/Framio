import type { Pool } from "pg";
import { SEAT_CAPACITY } from "./seats.ts";

// Keep this list in sync with database/seed.sql.
const demoMovieIds = [
  "demo-last-tram",
  "demo-orbit",
  "demo-paper-lanterns",
  "demo-signal-six",
  "demo-noon-kitchen",
  "demo-glass-river",
  "demo-blue-hour",
  "demo-tiny-railway",
  "demo-night-garden",
  "demo-supper",
];
const scheduleDays = 7;
const millisecondsPerDay = 86_400_000;

export function isDemoMovie(movieId: string) {
  return demoMovieIds.includes(movieId);
}

export async function ensureDemoScreenings(db: Pick<Pool, "query">, now = new Date()) {
  const first = new Date(now);
  first.setUTCHours(18, 0, 0, 0);
  if (first <= now) first.setUTCDate(first.getUTCDate() + 1);

  const slots = Array.from({ length: scheduleDays }, (_, day) =>
    new Date(first.getTime() + day * millisecondsPerDay).toISOString(),
  );
  const windowEnd = new Date(first);
  windowEnd.setUTCHours(0, 0, 0, 0);
  windowEnd.setUTCDate(windowEnd.getUTCDate() + scheduleDays);

  const { rows } = await db.query<{ movieId: string; startsAt: Date | null }>(
    `SELECT m.id AS "movieId", s.starts_at AS "startsAt"
     FROM public.movies m
     LEFT JOIN public.screenings s
       ON s.movie_id = m.id AND s.starts_at > $2 AND s.starts_at < $3
     WHERE m.id = ANY($1::text[])`,
    [demoMovieIds, now.toISOString(), windowEnd.toISOString()],
  );

  const daysByMovie = new Map<string, Set<string>>();
  for (const { movieId, startsAt } of rows) {
    const days = daysByMovie.get(movieId) ?? new Set<string>();
    if (startsAt) days.add(startsAt.toISOString().slice(0, 10));
    daysByMovie.set(movieId, days);
  }

  const missing = [...daysByMovie].flatMap(([movieId, days]) =>
    slots.filter((slot) => !days.has(slot.slice(0, 10))).map((startsAt) => ({ movieId, startsAt })),
  );
  if (!missing.length) return;

  await db.query(
    `INSERT INTO public.screenings (movie_id, starts_at, capacity)
     SELECT movie_id, starts_at, $3::integer
     FROM unnest($1::text[], $2::timestamptz[]) AS slots(movie_id, starts_at)
     WHERE starts_at > statement_timestamp()
     ORDER BY movie_id, starts_at
     ON CONFLICT (movie_id, starts_at) DO NOTHING`,
    [missing.map(({ movieId }) => movieId), missing.map(({ startsAt }) => startsAt), SEAT_CAPACITY],
  );
}
