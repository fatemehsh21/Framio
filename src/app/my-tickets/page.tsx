import { CalendarDays, Ticket as TicketIcon } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { RetryButton } from "@/components/ui/retry-button";
import { StatePanel } from "@/components/ui/state-panel";
import { listUserTickets } from "@/lib/bookings";
import { formatUtcDate } from "@/lib/date";
import pool from "@/lib/db";
import { formatUsd } from "@/lib/seats";
import { getViewerId } from "@/lib/viewer";

export const dynamic = "force-dynamic";

function TicketsLoading() {
  return (
    <div role="status">
      <p className="sr-only">Loading tickets…</p>
      <div aria-hidden="true" className="grid gap-4 md:grid-cols-2">
        {["block", "hidden md:block"].map((visibility) => (
          <div key={visibility} className={`${visibility} space-y-4 rounded-xl border border-border bg-card p-5`}>
            <div className="h-5 w-28 rounded bg-muted" />
            <div className="h-7 w-2/3 rounded bg-muted" />
            <div className="h-5 w-1/2 rounded bg-muted" />
            <div className="h-12 border-t border-border pt-4">
              <div className="h-5 w-1/3 rounded bg-muted" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

async function Tickets({ viewerId }: { viewerId: string }) {
  const tickets = await listUserTickets(pool, viewerId).catch(() => null);

  if (tickets === null) {
    return (
      <StatePanel
        title="Tickets are temporarily unavailable"
        description="We couldn’t load your bookings. Try again in a moment."
        action={<RetryButton />}
      />
    );
  }

  if (!tickets.length) {
    return (
      <StatePanel
        title="No tickets yet"
        description="Find a movie and choose a showtime to book your first ticket."
        action={<Link href="/" className={buttonVariants({ className: "min-h-11" })}>Browse movies</Link>}
      />
    );
  }

  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {tickets.map((ticket) => (
        <li key={ticket.id}>
          <Card className="h-full border border-border border-l-4 border-l-primary bg-gradient-card shadow-card">
            <CardContent className="flex h-full flex-col gap-4">
              <p className="text-sm text-muted-foreground">Booking #{ticket.id}</p>
              <h2 className="text-xl font-semibold wrap-break-word">{ticket.title}</h2>
              <div className="flex items-start gap-2 text-sm text-muted-foreground">
                <CalendarDays aria-hidden="true" className="size-4 shrink-0 text-primary" />
                <time dateTime={ticket.startsAt.toISOString()}>
                  {formatUtcDate(ticket.startsAt, "EEE, MMM d, yyyy 'at' h:mm a")} UTC
                </time>
              </div>
              <dl className="mt-auto grid grid-cols-[minmax(0,1fr)_auto] gap-4 border-t border-dashed border-border pt-4 text-sm">
                <div>
                  <dt className="text-muted-foreground">Seats</dt>
                  <dd className="mt-1 font-medium">{ticket.seats.join(", ") || "General admission"}</dd>
                </div>
                <div className="text-right">
                  <dt className="text-muted-foreground">Total</dt>
                  <dd className="mt-1 font-semibold text-primary">
                    {ticket.totalCents === null ? "Unavailable" : formatUsd(ticket.totalCents)}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  );
}

export default async function MyTicketsPage() {
  const viewerId = await getViewerId().catch(() => null);
  if (viewerId === undefined) redirect("/sign-in?next=%2Fmy-tickets");

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <h1 className="mb-6 flex items-center gap-3 text-3xl font-bold tracking-tight sm:text-4xl">
        <TicketIcon aria-hidden="true" className="size-8 text-primary" /> My Tickets
      </h1>
      {viewerId === null ? (
        <StatePanel
          title="Your account is temporarily unavailable"
          description="We couldn’t verify your session. Try again to view your tickets."
          action={<RetryButton />}
        />
      ) : (
        <Suspense fallback={<TicketsLoading />}>
          <Tickets viewerId={viewerId} />
        </Suspense>
      )}
    </main>
  );
}
