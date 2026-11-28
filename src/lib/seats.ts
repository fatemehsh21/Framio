export const SEAT_ROWS = ["A", "B", "C", "D", "E", "F", "G", "H"] as const;
export const SEAT_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
export const SEAT_CAPACITY = SEAT_ROWS.length * SEAT_NUMBERS.length;
const seatLabels = new Set<string>(SEAT_ROWS.flatMap((row) => SEAT_NUMBERS.map((number) => row + number)));

export function isScreeningId(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0 && value <= 2_147_483_647;
}

export function isSeatSelection(value: unknown): value is string[] {
  return Array.isArray(value) && value.length > 0 && value.length <= SEAT_CAPACITY &&
    Array.from(value).every((seat) => typeof seat === "string" && seatLabels.has(seat)) &&
    new Set(value).size === value.length;
}

export function toggleSeat(selected: string[], seat: string, booked: ReadonlySet<string>) {
  if (!seatLabels.has(seat) || booked.has(seat)) return selected;
  return selected.includes(seat) ? selected.filter((label) => label !== seat) : [...selected, seat];
}

export function bookingTotal(unitPriceCents: number, count: number) {
  return unitPriceCents * count;
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function formatUsd(cents: number) {
  return usd.format(cents / 100);
}
