-- Fictional demo catalog. Run manually on Neon dev after schema.sql and 002-assigned-seats.sql.
BEGIN;

INSERT INTO public.movies (id, title, description, category, duration_minutes, poster_path)
VALUES
    ('demo-last-tram', 'The Last Tram Home', 'On the last tram of the night, a driver helps a passenger retrace her route to find a missing violin.', 'Drama', 94, '/images/movies/demo-last-tram.webp'),
    ('demo-orbit', 'A Small Orbit', 'Two neighbors build a rooftop observatory and pick up a reply to a signal they never sent.', 'Sci-Fi', 107, '/images/movies/demo-orbit.webp'),
    ('demo-paper-lanterns', 'Paper Lantern Weather', 'With a storm rolling in, three cousins race to hang the lanterns for their neighborhood festival.', 'Family', 88, '/images/movies/demo-paper-lanterns.webp'),
    ('demo-signal-six', 'Signal at Six', 'A late-night radio host discovers a hidden message in a week of seemingly ordinary listener calls.', 'Mystery', 101, '/images/movies/demo-signal-six.webp'),
    ('demo-noon-kitchen', 'The Noon Kitchen', 'A mix-up pairs a stubborn baker with a food critic in the neighborhood cooking contest.', 'Comedy', 96, '/images/movies/demo-noon-kitchen.webp'),
    ('demo-glass-river', 'Beyond the Glass River', 'An apprentice mapmaker follows an uncharted river into the mountains to find her mentor''s missing journal.', 'Adventure', 112, '/images/movies/demo-glass-river.webp'),
    ('demo-blue-hour', 'The Blue Hour Postcard', 'An unsigned postcard sends a photographer through a coastal town in search of the person who wrote it.', 'Drama', 99, '/images/movies/demo-blue-hour.webp'),
    ('demo-tiny-railway', 'The Tiny Railway', 'A curious child stows away on a miniature train and discovers where it goes after the park closes.', 'Animation', 84, '/images/movies/demo-tiny-railway.webp'),
    ('demo-night-garden', 'Night Garden Club', 'Three gardeners follow the glow inside a shuttered greenhouse and find signs that someone has been tending it.', 'Mystery', 92, '/images/movies/demo-night-garden.webp'),
    ('demo-supper', 'Supper for Tomorrow', 'Old friends reopen their neighborhood diner for one last service and find their regulars have plans of their own.', 'Comedy', 103, '/images/movies/demo-supper.webp')
ON CONFLICT (id) DO NOTHING;

COMMIT;
