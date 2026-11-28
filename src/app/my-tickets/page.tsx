import { CalendarDays, Ticket as TicketIcon } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { listUserTickets } from "@/lib/bookings";
import { formatUtcDate } from "@/lib/date";
import pool from "@/lib/db";
import { formatUsd } from "@/lib/seats";
import { getViewerId } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export default async function MyTicketsPage() {
  const viewerId = await getViewerId().catch(() => null);
  if (viewerId === undefined) redirect("/sign-in?next=%2Fmy-tickets");
  const tickets = viewerId ? await listUserTickets(pool, viewerId).catch(() => null) : null;

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <h1 className="mb-6 flex items-center gap-3 text-3xl font-bold tracking-tight sm:text-4xl">
        <TicketIcon aria-hidden="true" className="size-8 text-primary" /> My Tickets
      </h1>
      {tickets?.length ? (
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
      ) : (
        <Card className="border border-dashed border-border bg-gradient-card py-12 text-center">
          <CardContent>
            <div className="mx-auto mb-4 grid size-14 place-items-center rounded-xl bg-primary/10 text-primary">
              <TicketIcon aria-hidden="true" className="size-7" />
            </div>
            <h2 className="text-xl font-semibold">{tickets ? "No tickets yet" : "Tickets are temporarily unavailable"}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {tickets ? "Choose a showtime and reserve your seats." : "Try again in a moment."}
            </p>
            {tickets && <Link href="/" className={buttonVariants({ className: "mt-5 min-h-11" })}>Browse movies</Link>}
          </CardContent>
        </Card>
      )}
    </main>
  );
}
