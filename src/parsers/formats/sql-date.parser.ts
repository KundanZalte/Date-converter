import type { DateParser, ParsedMatch } from "@/types/timestamp";
import { TimestampFormat } from "@/types/timestamp";

/**
 * Matches bare "2026-07-20 10:15:30" style timestamps as often produced by
 * SQL DATETIME columns and application logs. There is no timezone
 * information in this format; we treat it as UTC, which is the most common
 * convention for logs and databases. If a " UTC" suffix is present the
 * (longer, more specific) UtcLabelledParser match wins the overlap instead.
 */
export class SqlDateParser implements DateParser {
  regex = /\b(\d{4})-(\d{2})-(\d{2})\s(\d{2}):(\d{2}):(\d{2})\b/g;

  parse(match: RegExpExecArray): ParsedMatch | null {
    const [, year, month, day, hour, minute, second] = match;
    const date = new Date(
      Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second))
    );
    if (Number.isNaN(date.getTime())) {
      return null;
    }
    return { date, format: TimestampFormat.SQL_DATE };
  }
}
