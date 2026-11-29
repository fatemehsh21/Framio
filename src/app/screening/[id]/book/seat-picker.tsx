"use client";

import { CheckCircle, Ticket, X } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type KeyboardEvent } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { RetryButton } from "@/components/ui/retry-button";
import type { BookingResult } from "@/lib/bookings";
import { bookingTotal, formatUsd, SEAT_NUMBERS, SEAT_ROWS, toggleSeat } from "@/lib/seats";
import { cn } from "@/lib/utils";
import { bookSeats } from "./actions";

const seatStyles = {
  available: "border-muted-foreground/45 bg-muted text-foreground",
  selected: "border-primary bg-primary text-primary-foreground",
  booked: "border-border bg-background/70 text-muted-foreground",
};

const seatLabels = SEAT_ROWS.flatMap((row) => SEAT_NUMBERS.map((number) => row + number));

const messages = {
  conflict: "Some seats are no longer available. The map has been updated. Choose your seats again.",
  "sold-out": "No seats are available for this screening.",
  expired: "This screening has already started. Booking is closed.",
  "not-found": "This screening is no longer available.",
  unauthenticated: "Sign in to confirm your booking.",
  invalid: "Select valid seats on the map and try again.",
  error: "We could not confirm your booking. Check My Tickets before trying again.",
};

type SeatPickerProps = {
  screeningId: number;
  showtimesHref: string;
  bookedSeats: string[];
  capacity: number;
  unitPriceCents: number;
  expired: boolean;
  signedIn: boolean | null;
};

export default function SeatPicker(props: SeatPickerProps) {
  const [selected, setSelected] = useState<string[]>([]);
  const [focusedSeat, setFocusedSeat] = useState<string>();
  const [result, setResult] = useState<BookingResult>();
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);
  const booked = new Set(result && "bookedSeats" in result ? result.bookedSeats : props.bookedSeats);
  if (result?.status === "success") result.seats.forEach((seat) => booked.add(seat));

  const expired = props.expired || result?.status === "expired";
  const soldOut = result?.status === "sold-out" || booked.size >= props.capacity;
  const closedMessage = expired ? messages.expired
    : result?.status === "not-found" ? messages["not-found"]
    : soldOut ? messages["sold-out"] : undefined;
  const needsReview = result?.status === "error";
  const locked = Boolean(closedMessage) || needsReview || result?.status === "success";
  const tabSeat = focusedSeat && !booked.has(focusedSeat) ? focusedSeat : seatLabels.find((seat) => !booked.has(seat));
  const signInHref = `/sign-in?next=${encodeURIComponent(`/screening/${props.screeningId}/book`)}`;

  function moveSeatFocus(event: KeyboardEvent<HTMLButtonElement>, row: string, number: number) {
    const { key } = event;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(key)) return;

    event.preventDefault();
    const vertical = key === "ArrowUp" || key === "ArrowDown";
    const line = vertical ? SEAT_ROWS.map((seatRow) => seatRow + number) : SEAT_NUMBERS.map((seatNumber) => row + seatNumber);
    const position = line.indexOf(row + number);
    const backwards = key === "ArrowLeft" || key === "ArrowUp";
    const candidates = key === "Home" ? line
      : key === "End" ? line.reverse()
      : backwards ? line.slice(0, position).reverse() : line.slice(position + 1);
    const next = candidates.find((seat) => !booked.has(seat));
    if (next) event.currentTarget.closest("[data-seat-map]")?.querySelector<HTMLButtonElement>(`[data-seat="${next}"]`)?.focus();
  }

  async function submit() {
    if (submitting.current || locked || !props.signedIn || result?.status === "unauthenticated" || !selected.length) return;
    submitting.current = true;
    setPending(true);
    let response: BookingResult;
    try {
      response = await bookSeats(props.screeningId, selected);
    } catch {
      response = { status: "error" };
    }

    setResult(response);
    if (response.status === "conflict" || response.status === "sold-out" || response.status === "success") setSelected([]);
    submitting.current = response.status === "success" || response.status === "error";
    setPending(false);
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <section aria-labelledby="seat-map-title" className="min-w-0 rounded-2xl border border-border bg-gradient-card px-2 py-5 shadow-card sm:px-6 sm:py-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-2">
          <h2 id="seat-map-title" className="text-xl font-semibold">Seat map</h2>
          <span className="text-sm text-muted-foreground">
            {expired ? "Screening started" : result?.status === "not-found" ? "Screening unavailable" : `${Math.max(0, props.capacity - booked.size)} available`}
          </span>
        </div>
        <div className="mx-auto mt-7 max-w-[34rem]">
          <div className="mx-6 rounded-t-[50%] border-t-2 border-primary bg-linear-to-b from-primary/16 to-transparent pt-3 text-center text-xs font-semibold tracking-widest text-primary">
            SCREEN
          </div>
          <div data-seat-map="" role="group" aria-label="Seats" aria-describedby="seat-keyboard-help" className="mt-6 space-y-1.5">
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
                      data-seat={label}
                      aria-label={taken ? `Seat ${label}, booked` : `Seat ${label}`}
                      aria-pressed={taken ? undefined : pressed}
                      disabled={taken || locked || pending}
                      tabIndex={label === tabSeat && !locked && !pending ? 0 : -1}
                      onFocus={() => setFocusedSeat(label)}
                      onKeyDown={(event) => moveSeatFocus(event, row, number)}
                      onClick={() => {
                        setFocusedSeat(label);
                        setSelected((current) => toggleSeat(current, label, booked));
                      }}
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
        <p id="seat-keyboard-help" className="mt-3 text-center text-xs text-muted-foreground">Use arrow keys to move between seats. Press Space or Enter to select.</p>
      </section>

      <section aria-labelledby="summary-title" className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <h2 id="summary-title" className="flex items-center gap-2 text-xl font-semibold">
          <Ticket aria-hidden="true" className="size-5 text-primary" /> Booking summary
        </h2>
        <p role="status" className="sr-only">
          {pending ? "Booking seats…" : result?.status === "success" ? "Booking confirmed." : closedMessage}
        </p>
        {result?.status === "success" ? (
          <>
            <p className="mt-5 flex items-center gap-2 font-semibold text-primary"><CheckCircle aria-hidden="true" className="size-5" /> Booking confirmed</p>
            <dl className="mt-4 space-y-2 text-sm">
              <div><dt className="text-muted-foreground">Booked seats</dt><dd className="font-medium">{result.seats.join(", ")}</dd></div>
              <div><dt className="text-muted-foreground">Booking reference</dt><dd className="font-medium">#{result.bookingId}</dd></div>
              <div className="flex items-baseline justify-between gap-3 border-t border-border pt-3 font-semibold">
                <dt>Total</dt><dd className="text-xl">{formatUsd(result.totalCents)}</dd>
              </div>
            </dl>
            <Link href="/my-tickets" prefetch={false} className={buttonVariants({ className: "mt-5 min-h-11 w-full" })}>View My Tickets</Link>
          </>
        ) : closedMessage ? (
          <>
            <p className="mt-5 text-sm text-muted-foreground">{closedMessage}</p>
            <Link href={props.showtimesHref} prefetch={false} className={buttonVariants({ variant: "outline", className: "mt-4 min-h-11 w-full" })}>Find another showtime</Link>
          </>
        ) : needsReview ? (
          <>
            <p role="alert" className="mt-5 text-sm text-destructive">{messages.error}</p>
            <Link href="/my-tickets" prefetch={false} className={buttonVariants({ variant: "outline", className: "mt-4 min-h-11 w-full" })}>Check My Tickets</Link>
          </>
        ) : (
          <>
            <div className="mt-5 min-h-16" aria-live="polite" aria-atomic="true">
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
            {!pending && result && <p role="alert" className="mb-4 text-sm text-destructive">{messages[result.status]}</p>}
            {props.signedIn === null ? (
              <>
                <p className="mb-3 text-sm text-muted-foreground">We couldn’t verify your account. Try again to continue booking.</p>
                <RetryButton />
              </>
            ) : !props.signedIn || result?.status === "unauthenticated" ? (
              <Link href={signInHref} prefetch={false} className={buttonVariants({ className: "min-h-11 w-full" })}>Sign in to book</Link>
            ) : (
              <Button type="button" onClick={submit} disabled={pending || !selected.length} className="min-h-11 w-full">
                {pending ? "Booking seats…" : selected.length ? `Book ${selected.length} ${selected.length === 1 ? "seat" : "seats"}` : "Book seats"}
              </Button>
            )}
          </>
        )}
      </section>
    </div>
  );
}
