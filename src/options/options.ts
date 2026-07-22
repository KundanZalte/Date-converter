import { DateFormatPreference, DEFAULT_WHITELIST, type ExtensionSettings } from "@/types/settings";
import { StorageHelper } from "@/storage/storage-helper";
import { Logger } from "@/utils/logger";

const FALLBACK_TIMEZONES = [
  "UTC",
  "America/Los_Angeles",
  "America/Denver",
  "America/Chicago",
  "America/New_York",
  "America/Sao_Paulo",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Moscow",
  "Africa/Cairo",
  "Asia/Jerusalem",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Dhaka",
  "Asia/Bangkok",
  "Asia/Shanghai",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Australia/Sydney",
  "Pacific/Auckland",
];

function listTimezones(): string[] {
  const withSupportedValuesOf = Intl as unknown as { supportedValuesOf?: (key: string) => string[] };
  try {
    if (typeof withSupportedValuesOf.supportedValuesOf === "function") {
      return withSupportedValuesOf.supportedValuesOf("timeZone");
    }
  } catch (error) {
    Logger.warn("Intl.supportedValuesOf unavailable, using fallback timezone list.", error);
  }
  return FALLBACK_TIMEZONES;
}

const useBrowserTimezoneEl = document.getElementById("use-browser-timezone") as HTMLInputElement;
const preferredTimezoneEl = document.getElementById("preferred-timezone") as HTMLSelectElement;
const format24hEl = document.getElementById("format-24h") as HTMLInputElement;
const format12hEl = document.getElementById("format-12h") as HTMLInputElement;
const autoConvertEl = document.getElementById("auto-convert") as HTMLInputElement;
const whitelistChipsEl = document.getElementById("whitelist-chips") as HTMLElement;
const whitelistInputEl = document.getElementById("whitelist-input") as HTMLInputElement;
const whitelistAddEl = document.getElementById("whitelist-add") as HTMLButtonElement;
const tooltipEnabledEl = document.getElementById("tooltip-enabled") as HTMLInputElement;
const relativeTimeEnabledEl = document.getElementById("relative-time-enabled") as HTMLInputElement;
const darkTooltipEl = document.getElementById("dark-tooltip") as HTMLInputElement;
const highlightEnabledEl = document.getElementById("highlight-enabled") as HTMLInputElement;
const animationEnabledEl = document.getElementById("animation-enabled") as HTMLInputElement;
const toastEl = document.getElementById("toast") as HTMLElement;

let current: ExtensionSettings;
let toastTimer: ReturnType<typeof setTimeout> | undefined;

function showSavedToast(): void {
  toastEl.hidden = false;
  toastEl.classList.add("toast--visible");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove("toast--visible");
  }, 1400);
}

function populateTimezoneOptions(selected: string): void {
  preferredTimezoneEl.innerHTML = "";
  for (const zone of listTimezones()) {
    const option = document.createElement("option");
    option.value = zone;
    option.textContent = zone.replace(/_/g, " ");
    preferredTimezoneEl.appendChild(option);
  }
  preferredTimezoneEl.value = selected;
}

function renderWhitelist(whitelist: string[]): void {
  whitelistChipsEl.innerHTML = "";
  for (const entry of whitelist) {
    const chip = document.createElement("span");
    chip.className = "chip";
    chip.textContent = entry;

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "chip__remove";
    remove.setAttribute("aria-label", `Remove ${entry}`);
    remove.textContent = "×";
    remove.addEventListener("click", () => removeWhitelistEntry(entry));

    chip.appendChild(remove);
    whitelistChipsEl.appendChild(chip);
  }
}

function renderForm(settings: ExtensionSettings): void {
  useBrowserTimezoneEl.checked = settings.useBrowserTimezone;
  preferredTimezoneEl.disabled = settings.useBrowserTimezone;
  populateTimezoneOptions(settings.preferredTimezone);

  format24hEl.checked = settings.dateFormat === DateFormatPreference.TWENTY_FOUR_HOUR;
  format12hEl.checked = settings.dateFormat === DateFormatPreference.TWELVE_HOUR;

  autoConvertEl.checked = settings.autoConvert;
  renderWhitelist(settings.whitelist);

  tooltipEnabledEl.checked = settings.tooltipEnabled;
  relativeTimeEnabledEl.checked = settings.relativeTimeEnabled;
  darkTooltipEl.checked = settings.darkTooltip;
  highlightEnabledEl.checked = settings.highlightEnabled;
  animationEnabledEl.checked = settings.animationEnabled;
}

async function persist(partial: Partial<ExtensionSettings>): Promise<void> {
  current = await StorageHelper.updateSettings(partial);
  showSavedToast();
}

function removeWhitelistEntry(entry: string): void {
  const whitelist = current.whitelist.filter((item) => item !== entry);
  renderWhitelist(whitelist);
  persist({ whitelist }).catch((error) => Logger.error("Failed to remove whitelist entry.", error));
}

function addWhitelistEntry(): void {
  const value = whitelistInputEl.value.trim().toLowerCase();
  if (!value) return;
  if (current.whitelist.includes(value)) {
    whitelistInputEl.value = "";
    return;
  }
  const whitelist = [...current.whitelist, value];
  renderWhitelist(whitelist);
  whitelistInputEl.value = "";
  persist({ whitelist }).catch((error) => Logger.error("Failed to add whitelist entry.", error));
}

async function init(): Promise<void> {
  current = await StorageHelper.getSettings();
  if (current.whitelist.length === 0) {
    current = { ...current, whitelist: [...DEFAULT_WHITELIST] };
  }
  renderForm(current);
}

useBrowserTimezoneEl.addEventListener("change", () => {
  preferredTimezoneEl.disabled = useBrowserTimezoneEl.checked;
  persist({ useBrowserTimezone: useBrowserTimezoneEl.checked }).catch((error) =>
    Logger.error("Failed to save useBrowserTimezone.", error)
  );
});

preferredTimezoneEl.addEventListener("change", () => {
  persist({ preferredTimezone: preferredTimezoneEl.value }).catch((error) =>
    Logger.error("Failed to save preferredTimezone.", error)
  );
});

for (const [el, value] of [
  [format24hEl, DateFormatPreference.TWENTY_FOUR_HOUR],
  [format12hEl, DateFormatPreference.TWELVE_HOUR],
] as const) {
  el.addEventListener("change", () => {
    if (el.checked) {
      persist({ dateFormat: value }).catch((error) => Logger.error("Failed to save dateFormat.", error));
    }
  });
}

autoConvertEl.addEventListener("change", () => {
  persist({ autoConvert: autoConvertEl.checked }).catch((error) => Logger.error("Failed to save autoConvert.", error));
});

whitelistAddEl.addEventListener("click", addWhitelistEntry);
whitelistInputEl.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    addWhitelistEntry();
  }
});

tooltipEnabledEl.addEventListener("change", () => {
  persist({ tooltipEnabled: tooltipEnabledEl.checked }).catch((error) =>
    Logger.error("Failed to save tooltipEnabled.", error)
  );
});

relativeTimeEnabledEl.addEventListener("change", () => {
  persist({ relativeTimeEnabled: relativeTimeEnabledEl.checked }).catch((error) =>
    Logger.error("Failed to save relativeTimeEnabled.", error)
  );
});

darkTooltipEl.addEventListener("change", () => {
  persist({ darkTooltip: darkTooltipEl.checked }).catch((error) => Logger.error("Failed to save darkTooltip.", error));
});

highlightEnabledEl.addEventListener("change", () => {
  persist({ highlightEnabled: highlightEnabledEl.checked }).catch((error) =>
    Logger.error("Failed to save highlightEnabled.", error)
  );
});

animationEnabledEl.addEventListener("change", () => {
  persist({ animationEnabled: animationEnabledEl.checked }).catch((error) =>
    Logger.error("Failed to save animationEnabled.", error)
  );
});

init().catch((error) => Logger.error("Failed to initialize options page.", error));
