"use server";

import { createBooking, type BookingResult } from "@/lib/bookings";
import pool from "@/lib/db";
import { getViewerId } from "@/lib/viewer";

export async function bookSeats(screeningId: number, seats: string[]): Promise<BookingResult> {
  try {
    return await createBooking(pool, await getViewerId(), screeningId, seats);
  } catch {
    return { status: "error" };
  }
}
