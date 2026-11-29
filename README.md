# Framio

## Project Overview

Framio is a web application for booking cinema tickets. Browse movies and upcoming screenings, choose seats, and view confirmed bookings in My Tickets.

## Features

- Browse the movie catalog and view film details.
- Check upcoming screening times.
- Pick available seats from an interactive seat map.
- Create an account or sign in with email and password.
- Confirm a booking and view its reference, seats, and total in **My Tickets**.

## Tech Stack

- Next.js 15 (App Router), React 19, and TypeScript
- Tailwind CSS 4 and Base UI
- PostgreSQL with node-postgres (`pg`)
- Better Auth, React Hook Form, and Yup

## Getting Started

### Prerequisites

- Node.js 24.x and npm
- A PostgreSQL development database and access to a SQL client or your provider's SQL editor

### Installation

From the project directory, install the locked dependencies.

```sh
npm ci
```

### Environment variables

Copy [`.env.example`](.env.example) to `.env.local` using `cp .env.example .env.local` on macOS or Linux, or `Copy-Item .env.example .env.local` in PowerShell.

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Connection URL for your development PostgreSQL database. |
| `BETTER_AUTH_SECRET` | A unique secret generated with the command below. |
| `BETTER_AUTH_URL` | `http://localhost:3000`, or the origin you use to run the app. |

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

Keep `.env.local` private.

### Database setup

On a fresh development database, use the database specified by `DATABASE_URL` and complete these steps in order.

1. Create the Better Auth tables (`user`, `session`, `account`, and `verification`) in the `public` schema using [the project's auth configuration](src/lib/auth.ts). [Better Auth PostgreSQL setup](https://better-auth.com/docs/adapters/postgresql)
2. Apply [`database/schema.sql`](database/schema.sql) to create the cinema tables.
3. Apply [`database/002-assigned-seats.sql`](database/002-assigned-seats.sql) once to enable assigned seating.
4. Optionally apply [`database/seed.sql`](database/seed.sql) to add the demo movies. Open a demo movie's detail page to populate its upcoming screenings.

For an existing Framio database, apply only pending migrations. Use [`database/003-demo-catalog.sql`](database/003-demo-catalog.sql) to refresh the metadata and posters of existing demo movies.

### Run locally

```sh
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.
