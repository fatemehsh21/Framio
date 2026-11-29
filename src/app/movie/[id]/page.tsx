import { ArrowLeft, CalendarDays, Ticket } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import MoviePoster from "@/components/movie/MoviePoster";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { RetryButton } from "@/components/ui/retry-button";
import { StatePanel } from "@/components/ui/state-panel";
import { formatUtcDate } from "@/lib/date";
import { getMovie, listScreenings } from "@/lib/movies";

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
        <StatePanel
          heading="h1"
          title="Movie details are temporarily unavailable"
          description="We couldn’t load this movie. Try again in a moment."
          action={<RetryButton />}
        />
      ) : (
        <>
          <section aria-labelledby="movie-title" className="grid items-start gap-8 pt-2 md:grid-cols-[14rem_minmax(0,1fr)] md:gap-10 md:pt-4 lg:grid-cols-3">
            <MoviePoster key={movie.posterPath} path={movie.posterPath} title={movie.title} />
            <div className="min-w-0 md:pt-6 lg:col-span-2 lg:pt-10">
              <h1 id="movie-title" className="text-4xl leading-tight font-bold tracking-tight text-foreground wrap-anywhere sm:text-5xl lg:text-6xl">
                {movie.title}
              </h1>
              <div className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-2 text-sm text-muted-foreground">
                <span className="font-medium text-primary wrap-anywhere">{movie.category}</span>
                <span>{movie.durationMinutes} min</span>
              </div>
              <p className="mt-5 max-w-prose leading-relaxed text-muted-foreground wrap-anywhere sm:text-lg sm:leading-relaxed">
                {movie.description}
              </p>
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
