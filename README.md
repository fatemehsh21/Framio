# CineEntry

CineEntry is a movie ticket booking project built with Next.js, TypeScript, PostgreSQL, and Better Auth.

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

1. In the Neon Console, select the CineEntry project, open **SQL Editor**, and explicitly select the existing **dev** branch and its database. Confirm those selections in the Console before running either file.
2. Confirm that the dev database already has the Better Auth tables `user`, `session`, `account`, and `verification` in `public`. The cinema schema references `public."user"(id)`. If the auth tables are missing, provision them for the installed Better Auth version on dev first. [Better Auth PostgreSQL setup](https://better-auth.com/docs/adapters/postgresql)
3. On a fresh cinema database, run [database/schema.sql](database/schema.sql) once. On existing dev, keep the cinema tables and skip this step.
4. Follow the manual upgrade below. On a fresh cinema database, then run [database/seed.sql](database/seed.sql) in the same dev database. It adds ten fictional demo movies and one future screening per newly inserted movie. Rerunning it preserves existing movies and screenings. The seed has no poster URLs or bookings.
5. From **Connect** on the same Neon branch, copy the development database URL to `DATABASE_URL` in `.env.local` and restart the app. The home page reads the movie catalog from PostgreSQL at request time.

### Manual assigned-seat upgrade on Neon dev

1. Stop booking traffic on dev. In the Neon SQL Editor, confirm the selected branch is the existing **dev** branch and the database matches the app's dev connection. Keep the Better Auth and existing cinema tables in place.
2. Review the **Tables** view for `public.bookings` and `public.screenings`. The upgrade sets every screening to 80 seats and gives each existing general-admission booking one seat in booking-time order, using its ID to break ties. Booking IDs, owners, and timestamps are preserved. The historical unit price is unknown and My Tickets shows it as unavailable. If any screening has more than 80 bookings or the schema differs from [database/schema.sql](database/schema.sql), review and resolve the discrepancy before continuing.
3. Paste the complete [database/002-assigned-seats.sql](database/002-assigned-seats.sql) file into the SQL Editor and run it once. Confirm the transaction commits and `public.booking_seats` appears in **Tables**. If the script reports an error, stop and resolve the reported issue. The transaction keeps the old schema and data on failure.
4. The fixed layout is A–H, seats 1–10. New bookings use the screening's `ticket_price_cents` (default 1200 USD cents) and keep a snapshot in `bookings.unit_price_cents`. If prior demo screenings have expired, add a new future dev screening for an existing movie in the Neon Tables view using its movie ID and a UTC start time. The capacity and price columns have defaults. The seed only adds showtimes when it inserts new movies.
5. Point `.env.local` at this dev database, start the app, and open a movie with a future screening. Select two seats, sign in, select the seats again if returning from sign-in, then confirm the booking. Open **My Tickets** and verify the seats, total, and reference. Open the same screening in a second browser session to verify the booked seats are disabled. Sign in as a different dev user to verify the first user's booking is absent from My Tickets.

## Checks and production build

```bash
npm exec -- tsc --noEmit --incremental false
npm run lint
node --test tests/movies.test.mjs tests/date.test.mjs tests/bookings.test.mjs
npm run build
node --test tests/movie-details.test.mjs
npm run start
```

Configure the environment variables before building. The production build downloads Geist and Poppins from Google Fonts through `next/font/google`.
