import { ArrowLeft, CalendarDays } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import MoviePoster from "@/app/movie/[id]/movie-poster";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
  const viewerId = screening ? await getViewerId().catch(() => undefined) : undefined;

  return (
    <main className="mx-auto max-w-6xl px-3 py-6 sm:px-6 sm:py-10">
      <Link href={screening ? `/movie/${encodeURIComponent(screening.movieId)}` : "/"} className={buttonVariants({ variant: "ghost", className: "mb-5 min-h-11 text-muted-foreground" })}>
        <ArrowLeft aria-hidden="true" />
        {screening ? "Back to showtimes" : "Back to movies"}
      </Link>
      {screening ? (
        <>
          <header className="mb-6 flex items-center gap-4 rounded-2xl border border-border bg-gradient-hero p-4 sm:gap-6 sm:px-6">
            <MoviePoster key={screening.posterPath} path={screening.posterPath} title={screening.title} compact />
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
            bookedSeats={screening.bookedSeats}
            capacity={screening.capacity}
            unitPriceCents={screening.unitPriceCents}
            expired={screening.expired}
            signedIn={Boolean(viewerId)}
          />
        </>
      ) : (
        <Card className="border border-border bg-gradient-card py-12 text-center">
          <CardContent>
            <h1 className="text-2xl font-semibold">Seat availability is temporarily unavailable</h1>
            <p className="mt-2 text-muted-foreground">Try again in a moment.</p>
          </CardContent>
        </Card>
      )}
    </main>
  );
}
