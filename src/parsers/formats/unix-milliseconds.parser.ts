import type { DateParser, ParsedMatch } from "@/types/timestamp";
import { TimestampFormat } from "@/types/timestamp";

const MIN_MILLIS = 946_684_800_000; // 2000-01-01T00:00:00Z
const MAX_MILLIS = 4_102_444_800_000; // 2100-01-01T00:00:00Z

/** Matches bare 13-digit unix epoch milliseconds, e.g. "1753004532000". */
export class UnixMillisecondsParser implements DateParser {
  regex = /\b\d{13}\b/g;

  parse(match: RegExpExecArray): ParsedMatch | null {
    const value = Number(match[0]);
    if (value < MIN_MILLIS || value > MAX_MILLIS) {
      return null;
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return null;
    }
    return { date, format: TimestampFormat.UNIX_MILLISECONDS };
  }
}
