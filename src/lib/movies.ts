import "server-only";
import pool from "@/lib/db";

export type Movie = {
  id: string;
  title: string;
  description: string;
  category: string;
  durationMinutes: number;
  posterPath: string | null;
};

export type Screening = {
  id: number;
  movieId: string;
  startsAt: Date;
  capacity: number;
};

const movieColumns = `id, title, description, category,
  duration_minutes AS "durationMinutes", poster_path AS "posterPath"`;

export async function listMovies(): Promise<Movie[]> {
  const { rows } = await pool.query<Movie>(
    `SELECT ${movieColumns} FROM public.movies ORDER BY title, id`,
  );
  return rows;
}

export async function getMovie(id: string): Promise<Movie | null> {
  const { rows } = await pool.query<Movie>(
    `SELECT ${movieColumns} FROM public.movies WHERE id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function listScreenings(movieId: string): Promise<Screening[]> {
  const { rows } = await pool.query<Screening>(
    `SELECT id, movie_id AS "movieId", starts_at AS "startsAt", capacity
     FROM public.screenings
     WHERE movie_id = $1 AND starts_at >= CURRENT_TIMESTAMP
     ORDER BY starts_at, id`,
    [movieId],
  );
  return rows;
}
