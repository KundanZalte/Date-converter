import { Message, MessageAction, TabState } from "@/types/messaging";
import { resolveTargetTimezone, TimezoneFormatter } from "@/converter/timezone-formatter";
import { ParserHelper } from "@/parsers/parser-helper";
import { RelativeTimeFormatter } from "@/utils/relative-time";
import type { ExtensionSettings } from "@/types/settings";
import { StorageHelper } from "@/storage/storage-helper";
import { Logger } from "@/utils/logger";

const RESTRICTED_URL_PREFIXES = ["chrome://", "chrome-extension://", "edge://", "about:", "https://chrome.google.com/webstore"];

const convertToggle = document.getElementById("convert-toggle") as HTMLButtonElement;
const convertToggleLabel = document.getElementById("convert-toggle-label") as HTMLElement;
const hoverToggle = document.getElementById("hover-toggle") as HTMLButtonElement;
const statusBanner = document.getElementById("status-banner") as HTMLElement;
const zoneSubtitle = document.getElementById("zone-subtitle") as HTMLElement;
const timestampCount = document.getElementById("timestamp-count") as HTMLElement;
const donateLink = document.getElementById("donate-link") as HTMLButtonElement;
const settingsLink = document.getElementById("settings-link") as HTMLButtonElement;
const quickInput = document.getElementById("quick-input") as HTMLInputElement;
const quickConvert = document.getElementById("quick-convert") as HTMLButtonElement;
const quickHint = document.getElementById("quick-hint") as HTMLElement;
const quickResult = document.getElementById("quick-result") as HTMLElement;
const quickFormat = document.getElementById("quick-format") as HTMLElement;
const quickZoneLabel = document.getElementById("quick-zone-label") as HTMLElement;
const quickUtc = document.getElementById("quick-utc") as HTMLElement;
const quickLocal = document.getElementById("quick-local") as HTMLElement;
const quickRelative = document.getElementById("quick-relative") as HTMLElement;
const quickUnix = document.getElementById("quick-unix") as HTMLElement;
const quickIso = document.getElementById("quick-iso") as HTMLElement;
const quickCopy = document.getElementById("quick-copy") as HTMLButtonElement;

const PAYPAL_URL = "https://paypal.me/KundanZalte";

let activeTabId: number | null = null;
let currentQuickCopyText = "";

function showStatus(text: string): void {
  statusBanner.textContent = text;
  statusBanner.hidden = false;
}

function setControlsEnabled(enabled: boolean): void {
  convertToggle.disabled = !enabled;
  hoverToggle.disabled = !enabled;
}

function renderState(state: TabState): void {
  convertToggleLabel.textContent = state.isConverted ? "Restore Original" : "Convert Page";
  convertToggle.classList.toggle("is-active", state.isConverted);
  hoverToggle.setAttribute("aria-checked", String(state.hoverModeEnabled));
  timestampCount.textContent =
    state.timestampsFound > 0
      ? `${state.timestampsFound} element${state.timestampsFound === 1 ? "" : "s"} touched`
      : "";
}

async function getActiveTab(): Promise<chrome.tabs.Tab | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab ?? null;
}

function isRestrictedUrl(url: string | undefined): boolean {
  if (!url) return true;
  return RESTRICTED_URL_PREFIXES.some((prefix) => url.startsWith(prefix));
}

function showQuickMessage(message: string, isError = false): void {
  quickHint.textContent = message;
  quickHint.classList.toggle("quick-converter__hint--error", isError);
  quickResult.hidden = true;
}

function convertQuickInput(settings: ExtensionSettings): void {
  const input = quickInput.value.trim();
  if (!input) {
    showQuickMessage("Paste a timestamp to get started.", true);
    return;
  }

  const match = ParserHelper.findAllDates(input)[0];
  if (!match) {
    showQuickMessage("No recognizable timestamp found. Try an ISO or Unix timestamp.", true);
    return;
  }

  const zone = resolveTargetTimezone(settings);
  const utc = TimezoneFormatter.formatUtc(match.date, settings.dateFormat);
  const local = TimezoneFormatter.formatForDisplay(match.date, settings);
  const relative = RelativeTimeFormatter.format(match.date);
  const unix = TimezoneFormatter.toUnixEpoch(match.date);
  const iso = TimezoneFormatter.toIso(match.date);

  quickFormat.textContent = `${match.format} detected`;
  quickZoneLabel.textContent = zone.split("/").pop()?.replace(/_/g, " ") ?? "Local";
  quickUtc.textContent = utc;
  quickLocal.textContent = local;
  quickRelative.textContent = relative;
  quickUnix.textContent = unix;
  quickIso.textContent = iso;
  currentQuickCopyText = `UTC: ${utc}\n${zone}: ${local}\nRelative: ${relative}\nUnix: ${unix}\nISO 8601: ${iso}`;
  quickHint.textContent = match.raw === input ? "Timestamp converted successfully." : `Found “${match.raw}” in your input.`;
  quickHint.classList.remove("quick-converter__hint--error");
  quickResult.hidden = false;
}

/** Sends a message to the content script, injecting it first if it isn't loaded yet
 *  (e.g. the tab was already open before the extension was installed/updated). */
async function sendToActiveTab(action: MessageAction, payload?: unknown): Promise<TabState | null> {
  if (activeTabId === null) return null;
  const message: Message = { action, payload };

  try {
    return await chrome.tabs.sendMessage(activeTabId, message);
  } catch {
    try {
      await chrome.scripting.executeScript({
        target: { tabId: activeTabId },
        files: ["js/content.js"],
      });
      await chrome.scripting.insertCSS({
        target: { tabId: activeTabId },
        files: ["assets/tooltip.css", "assets/highlighter.css"],
      });
      return await chrome.tabs.sendMessage(activeTabId, message);
    } catch (error) {
      Logger.error("Could not reach the content script on this tab.", error);
      return null;
    }
  }
}

async function init(): Promise<void> {
  const settings = await StorageHelper.getSettings();
  zoneSubtitle.textContent = `Target zone: ${resolveTargetTimezone(settings)}`;

  const tab = await getActiveTab();
  if (!tab || tab.id === undefined) {
    showStatus("No active tab found.");
    return;
  }

  if (isRestrictedUrl(tab.url)) {
    showStatus("This page can't be converted by extensions.");
    return;
  }

  activeTabId = tab.id;
  const state = await sendToActiveTab(MessageAction.GET_STATE);
  if (!state) {
    showStatus("Couldn't connect to this page. Try reloading it.");
    return;
  }

  setControlsEnabled(true);
  renderState(state);
}

convertToggle.addEventListener("click", async () => {
  convertToggle.disabled = true;
  const isActive = convertToggle.classList.contains("is-active");
  const action = isActive ? MessageAction.RESTORE_PAGE : MessageAction.CONVERT_PAGE;
  const state = await sendToActiveTab(action);
  convertToggle.disabled = false;
  if (state) renderState(state);
});

hoverToggle.addEventListener("click", async () => {
  hoverToggle.disabled = true;
  const nextEnabled = hoverToggle.getAttribute("aria-checked") !== "true";
  const state = await sendToActiveTab(MessageAction.TOGGLE_HOVER_MODE, { enabled: nextEnabled });
  hoverToggle.disabled = false;
  if (state) renderState(state);
});

donateLink.addEventListener("click", () => {
  chrome.tabs.create({ url: PAYPAL_URL });
});

settingsLink.addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});

quickConvert.addEventListener("click", async () => {
  const settings = await StorageHelper.getSettings();
  convertQuickInput(settings);
});

quickInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    quickConvert.click();
  }
});

quickCopy.addEventListener("click", async () => {
  if (!currentQuickCopyText) return;
  try {
    await navigator.clipboard.writeText(currentQuickCopyText);
    quickCopy.textContent = "Copied";
    setTimeout(() => {
      quickCopy.textContent = "Copy all";
    }, 1200);
  } catch (error) {
    Logger.error("Could not copy converted timestamp.", error);
    quickCopy.textContent = "Copy failed";
  }
});

init().catch((error) => {
  Logger.error("Popup failed to initialize.", error);
  showStatus("Something went wrong opening this popup.");
});
