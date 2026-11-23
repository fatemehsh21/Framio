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

Keep `.env.local` private. Sign-up and sign-in require a reachable PostgreSQL database with the tables expected by the locked Better Auth version. The repository does not include database migrations. For an empty development database, provision the auth tables using the project's auth configuration and the [Better Auth PostgreSQL setup guide](https://better-auth.com/docs/adapters/postgresql). Next.js loads `.env.local` when it runs the app. If you use a separate schema tool, provide it with the same development environment variables.

## Checks and production build

```bash
npm exec -- tsc --noEmit --incremental false
npm run lint
npm run build
npm run start
```

Configure the environment variables before building. The production build downloads Geist and Poppins from Google Fonts through `next/font/google`.
