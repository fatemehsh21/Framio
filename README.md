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
3. Run [database/schema.sql](database/schema.sql) once in the SQL Editor. It creates the three cinema tables in a transaction.
4. Run [database/seed.sql](database/seed.sql) in the same dev database. It adds ten fictional demo movies and one future screening per newly inserted movie. Rerunning it preserves existing movies and screenings. The seed has no poster URLs or bookings.
5. From **Connect** on the same Neon branch, copy the development database URL to `DATABASE_URL` in `.env.local` and restart the app. The home page reads the movie catalog from PostgreSQL at request time.

A movie can have multiple screenings. A screening can have one booking per signed-in user. Bookings represent one general-admission ticket each. `capacity` stores the total seats for a screening. A future booking action must check capacity and create the booking in the same transaction while locking the screening row. The current demo only reads the catalog and screening data.

## Checks and production build

```bash
npm exec -- tsc --noEmit --incremental false
npm run lint
node --test tests/movies.test.mjs
npm run build
npm run start
```

Configure the environment variables before building. The production build downloads Geist and Poppins from Google Fonts through `next/font/google`.
