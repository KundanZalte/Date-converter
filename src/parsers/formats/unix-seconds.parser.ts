import type { DateParser, ParsedMatch } from "@/types/timestamp";
import { TimestampFormat } from "@/types/timestamp";

// 946684800  = 2000-01-01T00:00:00Z
// 4102444800 = 2100-01-01T00:00:00Z
const MIN_SECONDS = 946_684_800;
const MAX_SECONDS = 4_102_444_800;

/**
 * Matches bare 10-digit unix epoch seconds, e.g. "1753004532". Bounded to a
 * 2000-2100 date range so we don't misfire on arbitrary 10-digit numbers
 * (IDs, phone numbers, etc). Not perfect, but a reasonable heuristic.
 */
export class UnixSecondsParser implements DateParser {
  regex = /\b\d{10}\b/g;

  parse(match: RegExpExecArray): ParsedMatch | null {
    const value = Number(match[0]);
    if (value < MIN_SECONDS || value > MAX_SECONDS) {
      return null;
    }
    const date = new Date(value * 1000);
    if (Number.isNaN(date.getTime())) {
      return null;
    }
    return { date, format: TimestampFormat.UNIX_SECONDS };
  }
}
