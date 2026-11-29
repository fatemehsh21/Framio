import { ArrowLeft, CalendarDays } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import MoviePoster from "@/components/movie/MoviePoster";
import { buttonVariants } from "@/components/ui/button";
import { RetryButton } from "@/components/ui/retry-button";
import { StatePanel } from "@/components/ui/state-panel";
import { getBookingScreening } from "@/lib/bookings";
import { formatUtcDate } from "@/lib/date";
import pool from "@/lib/db";
import { isScreeningId } from "@/lib/seats";
import { getViewerId } from "@/lib/viewer";
import SeatPicker from "./seat-picker";

export const dynamic = "force-dynamic";

export default async function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const screeningId = Number(id);
  if (!/^[1-9][0-9]*$/.test(id) || !isScreeningId(screeningId)) notFound();

  const screening = await getBookingScreening(pool, screeningId).catch(() => undefined);
  if (screening === null) notFound();
  const viewerId = screening ? await getViewerId().catch(() => null) : undefined;
  const showtimesHref = screening ? `/movie/${encodeURIComponent(screening.movieId)}` : "/";

  return (
    <main className="mx-auto max-w-6xl px-3 py-6 sm:px-6 sm:py-10">
      <Link href={showtimesHref} className={buttonVariants({ variant: "ghost", className: "mb-5 min-h-11 text-muted-foreground" })}>
        <ArrowLeft aria-hidden="true" />
        {screening ? "Back to showtimes" : "Back to movies"}
      </Link>
      {screening ? (
        <>
          <header className="mb-6 flex items-center gap-4 rounded-2xl border border-border bg-gradient-hero p-4 sm:gap-6 sm:px-6">
            <MoviePoster key={screening.posterPath} path={screening.posterPath} title={screening.title} variant="booking" />
            <div className="min-w-0">
              <h1 className="text-sm font-semibold text-primary">Choose your seats</h1>
              <p className="mt-1 text-2xl font-bold wrap-break-word sm:text-4xl">{screening.title}</p>
              <div className="mt-2 flex items-start gap-2 text-sm text-muted-foreground">
                <CalendarDays aria-hidden="true" className="size-4 shrink-0 text-primary" />
                <time dateTime={screening.startsAt.toISOString()}>
                  {formatUtcDate(screening.startsAt, "EEE, MMM d, yyyy 'at' h:mm a")} UTC
                </time>
              </div>
            </div>
          </header>
          <SeatPicker
            key={screeningId}
            screeningId={screeningId}
            showtimesHref={showtimesHref}
            bookedSeats={screening.bookedSeats}
            capacity={screening.capacity}
            unitPriceCents={screening.unitPriceCents}
            expired={screening.expired}
            signedIn={viewerId === null ? null : Boolean(viewerId)}
          />
        </>
      ) : (
        <StatePanel
          heading="h1"
          title="Seat availability is temporarily unavailable"
          description="We couldn’t load the seat map. Try again in a moment."
          action={<RetryButton />}
        />
      )}
    </main>
  );
}
