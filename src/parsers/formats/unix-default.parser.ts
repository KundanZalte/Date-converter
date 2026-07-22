import type { DateParser, ParsedMatch } from "@/types/timestamp";
import { TimestampFormat } from "@/types/timestamp";

/**
 * Matches "Wed Jul 4 15:04:05 GMT 2050". The native Date constructor can parse
 * this format directly.
 */
export class UnixDefaultParser implements DateParser {
  regex = /\b(?:mon|tue|wed|thu|fri|sat|sun)\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\s+\d{1,2}\s+\d{2}:\d{2}:\d{2}\s+[a-zA-Z]{3,4}\s+\d{4}\b/gi;

  parse(match: RegExpExecArray): ParsedMatch | null {
    const raw = match[0];
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) {
      return null;
    }
    return {
      date,
      format: TimestampFormat.UNIX_DEFAULT,
    };
  }
}
