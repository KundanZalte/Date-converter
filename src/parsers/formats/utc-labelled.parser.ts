import type { DateParser, ParsedMatch } from "@/types/timestamp";
import { TimestampFormat } from "@/types/timestamp";

/** Matches "2026-07-20 10:15 UTC" or "2026-07-20 10:15:30 UTC". */
export class UtcLabelledParser implements DateParser {
  regex = /\b(\d{4})-(\d{2})-(\d{2})\s(\d{2}):(\d{2})(?::(\d{2}))?\sUTC\b/g;

  parse(match: RegExpExecArray): ParsedMatch | null {
    const [, year, month, day, hour, minute, second] = match;
    const date = new Date(
      Date.UTC(
        Number(year),
        Number(month) - 1,
        Number(day),
        Number(hour),
        Number(minute),
        second ? Number(second) : 0
      )
    );
    if (Number.isNaN(date.getTime())) {
      return null;
    }
    return { date, format: TimestampFormat.UTC_LABELLED };
  }
}
