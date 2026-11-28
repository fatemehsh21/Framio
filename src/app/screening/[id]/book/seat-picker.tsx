"use client";

import { CheckCircle, Ticket, X } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import type { BookingResult } from "@/lib/bookings";
import { bookingTotal, formatUsd, SEAT_NUMBERS, SEAT_ROWS, toggleSeat } from "@/lib/seats";
import { cn } from "@/lib/utils";
import { bookSeats } from "./actions";

const seatStyles = {
  available: "border-muted-foreground/45 bg-muted text-foreground",
  selected: "border-primary bg-primary text-primary-foreground",
  booked: "border-border bg-background/70 text-muted-foreground",
};

const messages = {
  conflict: "Some seats are no longer available. The map has been updated. Choose your seats again.",
  "sold-out": "This screening is sold out.",
  expired: "This screening has already started.",
  "not-found": "This screening is no longer available.",
  unauthenticated: "Sign in to confirm your booking.",
  invalid: "Select valid seats on the map and try again.",
  error: "We could not confirm your booking. Check My Tickets before trying again.",
};

type SeatPickerProps = {
  screeningId: number;
  bookedSeats: string[];
  capacity: number;
  unitPriceCents: number;
  expired: boolean;
  signedIn: boolean;
};

export default function SeatPicker(props: SeatPickerProps) {
  const [selected, setSelected] = useState<string[]>([]);
  const [result, setResult] = useState<BookingResult>();
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);
  const booked = new Set(result && "bookedSeats" in result ? result.bookedSeats : props.bookedSeats);
  if (result?.status === "success") result.seats.forEach((seat) => booked.add(seat));

  const expired = props.expired || result?.status === "expired";
  const soldOut = booked.size >= props.capacity;
  const locked = expired || soldOut || result?.status === "success" || result?.status === "not-found";
  const signInHref = `/sign-in?next=${encodeURIComponent(`/screening/${props.screeningId}/book`)}`;

  async function submit() {
    if (submitting.current || locked || !selected.length) return;
    submitting.current = true;
    setPending(true);
    try {
      const response = await bookSeats(props.screeningId, selected);
      setResult(response);
      if (response.status === "conflict" || response.status === "sold-out" || response.status === "success") setSelected([]);
    } catch {
      setResult({ status: "error" });
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <section aria-labelledby="seat-map-title" className="min-w-0 rounded-2xl border border-border bg-gradient-card px-2 py-5 shadow-card sm:px-6 sm:py-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-2">
          <h2 id="seat-map-title" className="text-xl font-semibold">Seat map</h2>
          <span className="text-sm text-muted-foreground">{expired ? "Screening started" : `${props.capacity - booked.size} available`}</span>
        </div>
        <div className="mx-auto mt-7 max-w-[34rem]">
          <div className="mx-6 rounded-t-[50%] border-t-2 border-primary bg-linear-to-b from-primary/16 to-transparent pt-3 text-center text-xs font-semibold tracking-widest text-primary">
            SCREEN
          </div>
          <div className="mt-6 space-y-1.5">
            {SEAT_ROWS.map((row) => (
              <div key={row} className="grid grid-cols-[1rem_repeat(10,minmax(0,1fr))] items-center gap-0.5 sm:grid-cols-[1.5rem_repeat(10,minmax(0,1fr))] sm:gap-2">
                <span aria-hidden="true" className="text-center text-xs font-semibold text-muted-foreground">{row}</span>
                {SEAT_NUMBERS.map((number) => {
                  const label = row + number;
                  const taken = booked.has(label);
                  const pressed = selected.includes(label);
                  const style = taken ? seatStyles.booked : pressed ? seatStyles.selected : seatStyles.available;
                  return (
                    <button
                      key={label}
                      type="button"
                      aria-label={taken ? `Seat ${label}, booked` : `Seat ${label}`}
                      aria-pressed={taken ? undefined : pressed}
                      disabled={taken || locked || pending}
                      onClick={() => setSelected((current) => toggleSeat(current, label, booked))}
                      className={cn(
                        "flex h-9 min-w-0 items-center justify-center rounded-t-lg rounded-b-sm border text-xs font-semibold tabular-nums enabled:hover:border-primary enabled:hover:brightness-110 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed motion-safe:transition-colors sm:h-11",
                        number === 6 && "ml-1 sm:ml-2",
                        style,
                      )}
                    >
                      {taken ? <X aria-hidden="true" className="size-3" /> : number}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        <ul aria-label="Seat legend" className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
          {(["available", "selected", "booked"] as const).map((state) => (
            <li key={state} className="flex items-center gap-2 capitalize">
              <span aria-hidden="true" className={cn("grid size-4 place-items-center rounded-t-md rounded-b-sm border", seatStyles[state])}>
                {state === "booked" && <X className="size-3" />}
              </span>
              {state}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="summary-title" className="rounded-2xl border border-border bg-gradient-card p-5 shadow-card sm:p-6">
        <h2 id="summary-title" className="flex items-center gap-2 text-xl font-semibold">
          <Ticket aria-hidden="true" className="size-5 text-primary" /> Booking summary
        </h2>
        {result?.status === "success" ? (
          <>
            <div role="status" className="mt-5 rounded-xl border border-primary/30 bg-primary/10 p-4">
              <p className="flex items-center gap-2 font-semibold text-primary"><CheckCircle aria-hidden="true" className="size-5" /> Booking confirmed</p>
              <p className="mt-3 text-sm">Seats {result.seats.join(", ")}</p>
              <p className="mt-1 text-sm">Booking #{result.bookingId}</p>
              <p className="mt-3 text-xl font-bold">{formatUsd(result.totalCents)}</p>
            </div>
            <Link href="/my-tickets" prefetch={false} className={buttonVariants({ className: "mt-5 min-h-11 w-full" })}>View My Tickets</Link>
          </>
        ) : (
          <>
            <div className="mt-5 min-h-16" aria-live="polite">
              <p className="text-sm font-medium">Selected seats</p>
              {selected.length ? (
                <ul className="mt-2 flex flex-wrap gap-2">
                  {selected.map((seat) => <li key={seat} className="rounded-md bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">{seat}</li>)}
                </ul>
              ) : <p className="mt-2 text-sm text-muted-foreground">No seats selected. Choose seats on the map.</p>}
            </div>
            <dl className="my-4 space-y-3 border-t border-border pt-4">
              <div className="flex justify-between text-sm">
                <dt className="text-muted-foreground">Price per seat</dt><dd>{formatUsd(props.unitPriceCents)}</dd>
              </div>
              <div className="flex items-center justify-between font-semibold">
                <dt>Total</dt><dd className="text-xl text-primary">{formatUsd(bookingTotal(props.unitPriceCents, selected.length))}</dd>
              </div>
            </dl>
            {result && <p role="alert" className="mb-4 text-sm text-primary">{messages[result.status]}</p>}
            {!result && (expired || soldOut) && <p role="status" className="mb-4 text-sm text-primary">{expired ? messages.expired : messages["sold-out"]}</p>}
            {!locked && (!props.signedIn || result?.status === "unauthenticated") ? (
              <Link href={signInHref} prefetch={false} className={buttonVariants({ className: "min-h-11 w-full bg-gradient-primary" })}>Sign in to book</Link>
            ) : (
              <Button type="button" onClick={submit} disabled={locked || pending || !selected.length} className="min-h-11 w-full bg-gradient-primary">
                {pending ? "Booking seats…" : selected.length ? `Book ${selected.length} ${selected.length === 1 ? "seat" : "seats"}` : "Book seats"}
              </Button>
            )}
          </>
        )}
      </section>
    </div>
  );
}
