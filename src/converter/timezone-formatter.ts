import { format } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import { DateFormatPreference, type ExtensionSettings } from "@/types/settings";

function pattern(dateFormat: DateFormatPreference): string {
  return dateFormat === DateFormatPreference.TWELVE_HOUR ? "d MMM yyyy, h:mm a" : "d MMM yyyy, HH:mm";
}

/** Resolves the "target" timezone for display, honoring the user's settings. */
export function resolveTargetTimezone(settings: ExtensionSettings): string {
  if (settings.useBrowserTimezone) {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    } catch {
      return "UTC";
    }
  }
  return settings.preferredTimezone || "UTC";
}

/** Short abbreviation for a timezone at a specific instant, e.g. "IST", "PDT". */
export function timezoneAbbreviation(date: Date, timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "short" }).formatToParts(date);
    const tz = parts.find((part) => part.type === "timeZoneName");
    return tz?.value ?? timeZone;
  } catch {
    return timeZone;
  }
}

export class TimezoneFormatter {
  /** Formats `date` in the given IANA timezone using the user's 12h/24h preference. */
  static formatInZone(date: Date, timeZone: string, dateFormat: DateFormatPreference): string {
    const zoned = toZonedTime(date, timeZone);
    return format(zoned, pattern(dateFormat));
  }

  /** Formats `date` in the settings' resolved target timezone, with abbreviation suffix. */
  static formatForDisplay(date: Date, settings: ExtensionSettings): string {
    const timeZone = resolveTargetTimezone(settings);
    const formatted = TimezoneFormatter.formatInZone(date, timeZone, settings.dateFormat);
    const abbreviation = timezoneAbbreviation(date, timeZone);
    return `${formatted} ${abbreviation}`;
  }

  static formatUtc(date: Date, dateFormat: DateFormatPreference): string {
    return `${TimezoneFormatter.formatInZone(date, "UTC", dateFormat)} UTC`;
  }

  static toIso(date: Date): string {
    return date.toISOString();
  }

  static toUnixEpoch(date: Date): string {
    return Math.floor(date.getTime() / 1000).toString();
  }
}
