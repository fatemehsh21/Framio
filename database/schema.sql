BEGIN;

CREATE TABLE public.movies (
    id text PRIMARY KEY,
    title text NOT NULL,
    description text NOT NULL,
    category text NOT NULL,
    duration_minutes integer NOT NULL CHECK (duration_minutes > 0),
    poster_path text CHECK (poster_path ~ '^/images/movies/[A-Za-z0-9][A-Za-z0-9._-]*$')
);

CREATE TABLE public.screenings (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    movie_id text NOT NULL REFERENCES public.movies (id),
    starts_at timestamptz NOT NULL,
    capacity integer NOT NULL CHECK (capacity > 0),
    UNIQUE (movie_id, starts_at)
);

CREATE TABLE public.bookings (
    id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    screening_id integer NOT NULL REFERENCES public.screenings (id),
    user_id text NOT NULL REFERENCES public."user" (id) ON DELETE CASCADE,
    booked_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (screening_id, user_id)
);

COMMIT;
