import type { DateParser, ParsedMatch } from "@/types/timestamp";
import { TimestampFormat } from "@/types/timestamp";

/**
 * Matches "2026-07-20T10:15:30Z", "2026-07-20T10:15:30.123Z" and
 * "2026-07-20T10:15:30+05:30". The native Date constructor parses all three
 * correctly, so parsing is just validation + delegating to `new Date(...)`.
 */
export class Iso8601Parser implements DateParser {
  regex = /\b\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:?\d{2})\b/g;

  parse(match: RegExpExecArray): ParsedMatch | null {
    const raw = match[0];
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) {
      return null;
    }
    const hasOffset = /[+-]\d{2}:?\d{2}$/.test(raw);
    return {
      date,
      format: hasOffset ? TimestampFormat.ISO8601_OFFSET : TimestampFormat.ISO8601,
    };
  }
}
