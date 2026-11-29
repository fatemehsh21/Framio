# Framio

Framio is a movie ticket booking project built with Next.js, TypeScript, PostgreSQL, and Better Auth.

## Local setup

1. Use Node.js **24.x** and npm.
2. Install the project's locked dependencies with `npm ci`.
3. Copy `.env.example` to `.env.local` in the project root. Use `Copy-Item .env.example .env.local` in PowerShell or `cp .env.example .env.local` in a POSIX shell.
4. Fill in the settings below, then run `npm run dev`.
5. Open [http://localhost:3000](http://localhost:3000).

| Variable | Local value |
| --- | --- |
| `DATABASE_URL` | Connection URL for your development PostgreSQL database. |
| `BETTER_AUTH_SECRET` | A unique secret. Generate one with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"`. |
| `BETTER_AUTH_URL` | `http://localhost:3000` by default. Update it if you use a different local origin. |

Keep `.env.local` private. Next.js loads it when the app runs.

## Cinema data on Neon dev

1. In the Neon Console, select the existing **CineEntry** project used by Framio, open **SQL Editor**, and explicitly select the existing **dev** branch and its database. Confirm those selections in the Console before running any SQL file.
2. Confirm that the dev database already has the Better Auth tables `user`, `session`, `account`, and `verification` in `public`. The cinema schema references `public."user"(id)`. If the auth tables are missing, provision them for the installed Better Auth version on dev first. [Better Auth PostgreSQL setup](https://better-auth.com/docs/adapters/postgresql)
3. On a fresh cinema database, run [database/schema.sql](database/schema.sql) once. On existing dev, keep the cinema tables and skip this step.
4. If the assigned-seat upgrade has yet to be applied, follow the manual upgrade below. To populate the demo catalog, run [database/seed.sql](database/seed.sql) in the same dev database. It adds ten fictional demo movies and preserves any existing rows.
5. From **Connect** on the same Neon branch, copy the development database URL to `DATABASE_URL` in `.env.local` and restart the app. The home page reads the movie catalog from PostgreSQL at request time.

### Refresh the demo catalog on existing Neon dev

Run [database/003-demo-catalog.sql](database/003-demo-catalog.sql) manually in the Neon SQL Editor on the **dev** branch. It updates the metadata and local poster paths of the ten existing demo movies by ID. Screenings and bookings keep their existing references. If any demo rows are missing, run [database/seed.sql](database/seed.sql) to insert them.

The local WebP posters in [public/images/movies](public/images/movies) are original illustrations generated for these fictional films with OpenAI ImageGen. No third-party poster art or reference images were used. See [OpenAI's terms on output ownership](https://openai.com/policies/terms-of-use/).

### Manual assigned-seat upgrade on Neon dev

1. Stop booking traffic on dev. In the Neon SQL Editor, confirm the selected branch is the existing **dev** branch and the database matches the app's dev connection. Keep the Better Auth and existing cinema tables in place.
2. Review the **Tables** view for `public.bookings` and `public.screenings`. The upgrade sets every screening to 80 seats and gives each existing general-admission booking one seat in booking-time order, using its ID to break ties. Booking IDs, owners, and timestamps are preserved. The historical unit price is unknown and My Tickets shows it as unavailable. If any screening has more than 80 bookings or the schema differs from [database/schema.sql](database/schema.sql), review and resolve the discrepancy before continuing.
3. Paste the complete [database/002-assigned-seats.sql](database/002-assigned-seats.sql) file into the SQL Editor and run it once. Confirm the transaction commits and `public.booking_seats` appears in **Tables**. If the script reports an error, stop and resolve the reported issue. The transaction keeps the old schema and data on failure.
4. The fixed layout is A–H, seats 1–10. New bookings use the screening's `ticket_price_cents` (default 1200 USD cents) and keep a snapshot in `bookings.unit_price_cents`.
5. Point `.env.local` at this dev database, start the app, and open a seeded demo movie. Select two seats, sign in, select the seats again if returning from sign-in, then confirm the booking. Open **My Tickets** and verify the seats, total, and reference. Open the same screening in a second browser session to verify the booked seats are disabled. Sign in as a different dev user to verify the first user's booking is absent from My Tickets.

### Rolling demo screenings

Opening any seeded movie's details refreshes the next seven daily slots for all seeded movies present in PostgreSQL. New screenings start at 18:00 UTC. The schedule starts today while that slot is still upcoming and tomorrow once it has started. A future screening already on a target UTC day counts for that movie, including one at a different time. Each new screening has 80 seats and uses the database's default ticket price.

The refresh reads the upcoming schedule first and issues an insert only when it finds gaps. The existing `UNIQUE (movie_id, starts_at)` constraint in [database/schema.sql](database/schema.sql) and `ON CONFLICT DO NOTHING` handle concurrent refreshes. No new migration is required. Existing screenings and their bookings and seats are retained, including past screenings.

## Checks and production build

```bash
npm exec -- tsc --noEmit --incremental false
npm run lint
npm run build
node --test "tests/*.test.mjs"
npm run start
```

Configure the environment variables before building. For public hosting, set `BETTER_AUTH_URL` to the canonical HTTPS origin and use a production-only `BETTER_AUTH_SECRET` and `DATABASE_URL`. Keep the database connection and secret in the hosting provider's private environment settings. If a reverse proxy fronts the app, preserve the public host and ensure it replaces client-supplied IP headers so Better Auth's default IP-based limits are effective. See [Better Auth's security documentation](https://better-auth.com/docs/reference/security).

The HTTP tests use the production build with a mocked PostgreSQL pool. Run the build first. To verify actual database locking and session persistence before publishing, use an isolated staging environment and the deployed schema.

Development and production builds use the bundled Geist Sans Variable font from [Vercel’s Geist v1.9.2 release](https://github.com/vercel/geist-font/releases/tag/v1.9.2). Its [SIL Open Font License](src/fonts/OFL.txt) is included with the font.
