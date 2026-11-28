-- Run once, manually, against the existing Neon dev cinema schema.
BEGIN;

LOCK TABLE public.screenings, public.bookings IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM public.bookings GROUP BY screening_id HAVING count(*) > 80) THEN
        RAISE EXCEPTION 'A screening has more than 80 legacy bookings. Resolve it before upgrading.';
    END IF;
END;
$$;

UPDATE public.screenings SET capacity = 80 WHERE capacity <> 80;
ALTER TABLE public.screenings
    ALTER COLUMN capacity SET DEFAULT 80,
    ADD CONSTRAINT screenings_assigned_capacity CHECK (capacity = 80),
    ADD COLUMN ticket_price_cents integer NOT NULL DEFAULT 1200 CHECK (ticket_price_cents >= 0);

ALTER TABLE public.bookings
    DROP CONSTRAINT bookings_screening_id_user_id_key,
    ADD CONSTRAINT bookings_id_screening_id_key UNIQUE (id, screening_id),
    ADD COLUMN unit_price_cents integer CHECK (unit_price_cents >= 0);

CREATE INDEX bookings_user_history_idx ON public.bookings (user_id, booked_at DESC, id DESC);

CREATE TABLE public.booking_seats (
    booking_id integer NOT NULL,
    screening_id integer NOT NULL,
    seat_label text NOT NULL CHECK (seat_label ~ '^[A-H](10|[1-9])$'),
    PRIMARY KEY (booking_id, seat_label),
    CONSTRAINT booking_seats_screening_label_key UNIQUE (screening_id, seat_label),
    FOREIGN KEY (booking_id, screening_id)
        REFERENCES public.bookings (id, screening_id) ON DELETE CASCADE
);

-- Legacy tickets were general admission. Assign one seat per original booking
-- in booking order, and preserve NULL for the unrecorded historical price.
WITH numbered AS (
    SELECT id, screening_id,
        (row_number() OVER (PARTITION BY screening_id ORDER BY booked_at, id) - 1)::integer AS seat_index
    FROM public.bookings
)
INSERT INTO public.booking_seats (booking_id, screening_id, seat_label)
SELECT id, screening_id, chr(65 + seat_index / 10) || (1 + seat_index % 10)::text
FROM numbered;

COMMIT;
