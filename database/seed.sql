-- Fictional demo titles. No poster URLs or user records are seeded.
-- Run manually on Neon dev after database/schema.sql.
BEGIN;

WITH inserted_movies AS (
    INSERT INTO public.movies (id, title, description, category, duration_minutes)
    VALUES
        ('demo-last-tram', 'The Last Tram Home', 'A night-shift driver helps a stranger find a lost instrument before the final stop.', 'Drama', 94),
        ('demo-orbit', 'A Small Orbit', 'Two neighbors build a rooftop observatory and receive a reply to a signal they never sent.', 'Sci-fi', 107),
        ('demo-paper-lanterns', 'Paper Lantern Weather', 'Three cousins race the rain to finish their neighborhood lantern festival.', 'Family', 88),
        ('demo-signal-six', 'Signal at Six', 'A radio host pieces together an unexpected message hidden in a week of listener calls.', 'Mystery', 101),
        ('demo-noon-kitchen', 'The Noon Kitchen', 'A baker and a food critic are mistakenly paired in a neighborhood cooking contest.', 'Comedy', 96),
        ('demo-glass-river', 'Beyond the Glass River', 'An apprentice mapmaker follows an uncharted river to recover her mentor''s missing journal.', 'Adventure', 112),
        ('demo-blue-hour', 'The Blue Hour Postcard', 'A photographer traces the route of an unsigned postcard through a coastal town.', 'Drama', 99),
        ('demo-tiny-railway', 'The Tiny Railway', 'A child discovers that the town''s miniature railway runs an extra route after closing time.', 'Animation', 84),
        ('demo-night-garden', 'Night Garden Club', 'A group of gardeners investigates why a closed greenhouse lights up every evening.', 'Mystery', 92),
        ('demo-supper', 'Supper for Tomorrow', 'Old friends reopen a neighborhood diner for one last evening and discover how much has changed.', 'Comedy', 103)
    ON CONFLICT (id) DO NOTHING
    RETURNING id
)
INSERT INTO public.screenings (movie_id, starts_at, capacity)
SELECT id,
    CURRENT_TIMESTAMP + INTERVAL '1 day' + 3 * INTERVAL '1 hour' * ROW_NUMBER() OVER (ORDER BY id),
    80
FROM inserted_movies;

COMMIT;
