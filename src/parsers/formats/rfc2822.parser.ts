import type { DateParser, ParsedMatch } from "@/types/timestamp";
import { TimestampFormat } from "@/types/timestamp";

const MONTHS: Record<string, number> = {
  Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5,
  Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11,
};

/** Matches "Tue, 20 Jul 2026 10:15 GMT" and "Tue, 20 Jul 2026 10:15:30 +0000". */
export class Rfc2822Parser implements DateParser {
  regex =
    /\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun),\s(\d{1,2})\s(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s(\d{4})\s(\d{2}):(\d{2})(?::(\d{2}))?\s(GMT|UTC|[+-]\d{4})\b/g;

  parse(match: RegExpExecArray): ParsedMatch | null {
    const [, day, monthName, year, hour, minute, second, zone] = match;
    const month = MONTHS[monthName];
    if (month === undefined) {
      return null;
    }

    let utcMillis = Date.UTC(
      Number(year),
      month,
      Number(day),
      Number(hour),
      Number(minute),
      second ? Number(second) : 0
    );

    if (zone !== "GMT" && zone !== "UTC") {
      const sign = zone.startsWith("-") ? -1 : 1;
      const offsetHours = Number(zone.slice(1, 3));
      const offsetMinutes = Number(zone.slice(3, 5));
      utcMillis -= sign * (offsetHours * 60 + offsetMinutes) * 60_000;
    }

    const date = new Date(utcMillis);
    if (Number.isNaN(date.getTime())) {
      return null;
    }
    return { date, format: TimestampFormat.RFC2822 };
  }
}
