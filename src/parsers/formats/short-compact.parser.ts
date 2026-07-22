import type { DateParser, ParsedMatch } from "@/types/timestamp";
import { TimestampFormat } from "@/types/timestamp";

/**
 * Matches "04/07/50 15:04 GMT". Assumes DD/MM/YY format.
 * Handles 2-digit years: 00-68 -> 2000s, 69-99 -> 1900s.
 */
export class ShortCompactParser implements DateParser {
  // Groups: 1=day, 2=month, 3=year, 4=hour, 5=minute, 6=timezone
  regex = /\b(\d{2})\/(\d{2})\/(\d{2})\s+(\d{2}):(\d{2})\s+([a-zA-Z]{3,4})\b/g;

  parse(match: RegExpExecArray): ParsedMatch | null {
    const [, dayStr, monthStr, yearStr, hourStr, minuteStr, timezoneStr] = match;

    const day = parseInt(dayStr, 10);
    const month = parseInt(monthStr, 10) - 1; // Month is 0-indexed in JS Date
    let year = parseInt(yearStr, 10);
    const hour = parseInt(hourStr, 10);
    const minute = parseInt(minuteStr, 10);

    if (year >= 0 && year <= 68) {
      year += 2000;
    } else if (year >= 69 && year <= 99) {
      year += 1900;
    }

    // The Date constructor doesn't reliably handle timezone abbreviations.
    // We'll construct a UTC date and let the formatter handle conversions.
    // This is a simplification and might not be accurate for all timezones.
    const dateString = `${year}-${(month + 1).toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}T${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}:00Z`;

    const date = new Date(dateString);

    // We need to account for the timezone offset from the original string.
    // This is a very simplified way and might not be correct for all timezones.
    // A proper implementation would require a timezone library.
    if (timezoneStr.toUpperCase() !== 'GMT' && timezoneStr.toUpperCase() !== 'UTC') {
      // This is a very naive way to handle timezones.
      // For now, we will just parse as UTC and let the display handle it.
    }

    if (Number.isNaN(date.getTime())) {
      return null;
    }

    return {
      date,
      format: TimestampFormat.SHORT_COMPACT,
    };
  }
}
