import type { DateParser, ParsedMatch } from "@/types/timestamp";
import { TimestampFormat } from "@/types/timestamp";

export class NaturalLanguageParser implements DateParser {
  // Regex to match "11:55 pm, Tuesday, 21 July 2026 (IST)"
  // Groups: 1=hour, 2=minute, 3=am/pm, 4=weekday, 5=day, 6=month, 7=year, 8=timezone
  regex = /(\d{1,2}):(\d{2})\s*(am|pm),?\s*([a-zA-Z]+),?\s*(\d{1,2})\s*([a-zA-Z]+)\s*(\d{4})\s*\(([a-zA-Z]{2,5})\)/gi;

  private readonly monthMap: { [key: string]: number } = {
    january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
    july: 6, august: 7, september: 8, october: 9, november: 10, december: 11,
    jan: 0, feb: 1, mar: 2, apr: 3, jun: 5,
    jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
  };

  parse(match: RegExpExecArray): ParsedMatch | null {
    const [
      , // full match (unused)
      hourStr,
      minuteStr,
      ampm,
      weekday, // unused for Date constructor
      dayStr,
      monthStr,
      yearStr,
      timezoneStr,
    ] = match;

    let hour = parseInt(hourStr, 10);
    const minute = parseInt(minuteStr, 10);
    const day = parseInt(dayStr, 10);
    const year = parseInt(yearStr, 10);
    const month = this.monthMap[monthStr.toLowerCase()];

    if (ampm.toLowerCase() === "pm" && hour < 12) {
      hour += 12;
    }
    if (ampm.toLowerCase() === "am" && hour === 12) {
      hour = 0; // 12 AM is midnight
    }

    const date = new Date(year, month, day, hour, minute);

    if (Number.isNaN(date.getTime())) {
      return null;
    }

    return {
      date,
      format: TimestampFormat.NATURAL_LANGUAGE,
    };
  }
}
