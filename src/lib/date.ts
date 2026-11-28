import { format } from "date-fns";
import { enUS } from "date-fns/locale";

class UtcDate extends Date {
  override getTimezoneOffset() {
    return 0;
  }
}

// date-fns uses local Date methods, including setters for week and day-of-year
// formats. Use their UTC equivalents on this subclass without shifting the instant.
for (const [method, descriptor] of Object.entries(Object.getOwnPropertyDescriptors(Date.prototype))) {
  if (method.startsWith("getUTC") || method.startsWith("setUTC")) {
    Object.defineProperty(UtcDate.prototype, method.replace("UTC", ""), descriptor);
  }
}

export function formatUtcDate(date: Date, pattern: string): string {
  return format(new UtcDate(date.getTime()), pattern, { locale: enUS });
}
