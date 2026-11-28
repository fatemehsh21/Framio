import { ArrowLeft, CalendarDays, Clock, Ticket } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatUtcDate } from "@/lib/date";
import { getMovie, listScreenings } from "@/lib/movies";
import MoviePoster from "./movie-poster";

export const dynamic = "force-dynamic";

function ScreeningsLoading() {
  return (
    <div role="status" className="rounded-xl border border-border bg-card p-5">
      <p className="text-sm text-muted-foreground">Loading screenings…</p>
      <div aria-hidden="true" className="mt-3 h-3 w-36 rounded-full bg-muted motion-safe:animate-pulse" />
    </div>
  );
}

async function MovieScreenings({ movieId }: { movieId: string }) {
  const screenings = await listScreenings(movieId).catch(() => null);

  if (!screenings?.length) {
    return (
      <Card className="border border-dashed border-border bg-gradient-card py-8 text-center sm:py-10">
        <CardContent>
          <CalendarDays aria-hidden="true" className="mx-auto mb-4 size-8 text-primary" />
          <h3 className="text-lg font-semibold">
            {screenings ? "No upcoming screenings" : "Screenings are temporarily unavailable"}
          </h3>
          <p className="mt-2 text-muted-foreground">
            {screenings ? "Check back for new showtimes." : "Try again in a moment."}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <p className="mb-4 text-sm text-muted-foreground">All times in UTC.</p>
      <ol className="space-y-3">
        {screenings.map((screening) => (
          <li key={screening.id}>
            <Card className="border border-border bg-gradient-card shadow-card">
              <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div className="flex min-w-0 items-center gap-3">
                  <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                    <CalendarDays className="size-5" />
                  </span>
                  <time dateTime={screening.startsAt.toISOString()} lang="en-US" className="min-w-0">
                    <span className="block text-sm font-semibold text-foreground">
                      {formatUtcDate(screening.startsAt, "EEEE, MMMM d, yyyy")}
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      {formatUtcDate(screening.startsAt, "h:mm a")}
                    </span>
                  </time>
                </div>
                <Link href={`/screening/${screening.id}/book`} prefetch={false} className={buttonVariants({ variant: "outline", className: "min-h-11 w-full sm:w-auto" })}>
                  <Ticket aria-hidden="true" />
                  Select seats
                </Link>
              </CardContent>
            </Card>
          </li>
        ))}
      </ol>
    </>
  );
}

export default async function MoviePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const movie = await getMovie(id).catch(() => undefined);

  if (movie === null) notFound();

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <Link href="/" className={buttonVariants({ variant: "ghost", className: "mb-5 min-h-11 px-3 text-muted-foreground" })}>
        <ArrowLeft aria-hidden="true" />
        Back to movies
      </Link>

      {movie === undefined ? (
        <Card className="border border-border bg-gradient-card py-12 text-center">
          <CardContent>
            <h1 className="text-2xl font-semibold">Movie details are temporarily unavailable</h1>
            <p className="mt-3 text-muted-foreground">Try again in a moment.</p>
          </CardContent>
        </Card>
      ) : (
        <>
          <section aria-labelledby="movie-title" className="relative isolate overflow-hidden rounded-2xl border border-border bg-gradient-hero shadow-elegant">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_left,color-mix(in_srgb,var(--color-primary)_12%,transparent),transparent_65%)]" />
            <div className="grid items-center gap-7 p-5 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)] sm:gap-8 sm:p-8 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-12 lg:p-10">
              <MoviePoster key={movie.posterPath} path={movie.posterPath} title={movie.title} />
              <div className="min-w-0">
                <div className="mb-4 flex flex-wrap items-center gap-3">
                  <Badge className="bg-gradient-primary text-primary-foreground">{movie.category}</Badge>
                  <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Clock aria-hidden="true" className="size-4" />
                    {movie.durationMinutes} min
                  </span>
                </div>
                <h1 id="movie-title" className="break-words text-4xl leading-tight font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
                  {movie.title}
                </h1>
                <p className="mt-4 max-w-prose leading-relaxed break-words text-muted-foreground sm:text-lg">
                  {movie.description}
                </p>
              </div>
            </div>
          </section>

          <section aria-labelledby="screenings-title" className="mt-9 sm:mt-12">
            <h2 id="screenings-title" className="mb-4 text-2xl font-bold tracking-tight sm:text-3xl">
              Upcoming screenings
            </h2>
            <Suspense fallback={<ScreeningsLoading />}>
              <MovieScreenings movieId={movie.id} />
            </Suspense>
          </section>
        </>
      )}
    </main>
  );
}
