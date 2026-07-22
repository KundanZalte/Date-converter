export enum DateFormatPreference {
  TWELVE_HOUR = "12h",
  TWENTY_FOUR_HOUR = "24h",
}

export interface ExtensionSettings {
  /** When true, ignore `preferredTimezone` and use the OS/browser timezone. */
  useBrowserTimezone: boolean;
  /** IANA timezone name, e.g. "Asia/Kolkata". Ignored when useBrowserTimezone is true. */
  preferredTimezone: string;
  dateFormat: DateFormatPreference;
  /** Automatically convert pages on load when the hostname matches the whitelist. */
  autoConvert: boolean;
  /** Hostname substrings that auto-convert applies to. */
  whitelist: string[];
  tooltipEnabled: boolean;
  relativeTimeEnabled: boolean;
  highlightEnabled: boolean;
  darkTooltip: boolean;
  animationEnabled: boolean;
}

export const DEFAULT_WHITELIST: string[] = [
  "github.com",
  "dev.azure.com",
  "portal.azure.com",
  "atlassian.net", // Jira / Confluence cloud
  "grafana",
  "kibana",
  "service-now.com",
  "jenkins",
  "console.aws.amazon.com",
];

function detectBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export const DEFAULT_SETTINGS: ExtensionSettings = {
  useBrowserTimezone: true,
  preferredTimezone: detectBrowserTimezone(),
  dateFormat: DateFormatPreference.TWENTY_FOUR_HOUR,
  autoConvert: false,
  whitelist: DEFAULT_WHITELIST,
  tooltipEnabled: true,
  relativeTimeEnabled: true,
  highlightEnabled: true,
  darkTooltip: true,
  animationEnabled: true,
};
