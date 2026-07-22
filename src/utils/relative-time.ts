import {
  differenceInCalendarDays,
  differenceInHours,
  differenceInMinutes,
  format,
  formatDistanceToNowStrict,
  isToday,
  isYesterday,
} from "date-fns";

/**
 * Produces short, human phrases: "2 minutes ago", "Yesterday",
 * "Last Monday", "3 weeks ago" -- matching the spec's relative-time examples.
 */
export class RelativeTimeFormatter {
  static format(date: Date, now: Date = new Date()): string {
    if (Number.isNaN(date.getTime())) {
      return "Unknown";
    }

    if (date.getTime() > now.getTime()) {
      // Future timestamp (clock skew, scheduled event, etc).
      return formatDistanceToNowStrict(date, { addSuffix: true });
    }

    if (isToday(date)) {
      const minutes = differenceInMinutes(now, date);
      if (minutes < 1) return "Just now";
      if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
      const hours = differenceInHours(now, date);
      return `${hours} hour${hours === 1 ? "" : "s"} ago`;
    }

    if (isYesterday(date)) {
      return "Yesterday";
    }

    const dayDiff = differenceInCalendarDays(now, date);
    if (dayDiff > 1 && dayDiff < 7) {
      return `Last ${format(date, "EEEE")}`;
    }

    return formatDistanceToNowStrict(date, { addSuffix: true });
  }
}
