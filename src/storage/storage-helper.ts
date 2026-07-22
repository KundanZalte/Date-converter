import { DEFAULT_SETTINGS, type ExtensionSettings } from "@/types/settings";
import { Logger } from "@/utils/logger";

const STORAGE_KEY = "ttz_settings";

/** Every read/write to chrome.storage.sync for extension settings goes through here. */
export class StorageHelper {
  static async getSettings(): Promise<ExtensionSettings> {
    if (!chrome.storage || !chrome.storage.sync) {
      return { ...DEFAULT_SETTINGS };
    }
    try {
      const stored = await chrome.storage.sync.get(STORAGE_KEY);
      const saved = stored[STORAGE_KEY] as Partial<ExtensionSettings> | undefined;
      return { ...DEFAULT_SETTINGS, ...saved };
    } catch (error) {
      Logger.error("Failed to read settings, falling back to defaults.", error);
      return { ...DEFAULT_SETTINGS };
    }
  }

  static async saveSettings(settings: ExtensionSettings): Promise<void> {
    if (!chrome.storage || !chrome.storage.sync) {
      return;
    }
    try {
      await chrome.storage.sync.set({ [STORAGE_KEY]: settings });
    } catch (error) {
      Logger.error("Failed to save settings.", error);
      throw error;
    }
  }

  static async updateSettings(partial: Partial<ExtensionSettings>): Promise<ExtensionSettings> {
    const current = await StorageHelper.getSettings();
    const next = { ...current, ...partial };
    await StorageHelper.saveSettings(next);
    return next;
  }

  /** Fires whenever settings change, from any context (popup, options, background). */
  static onSettingsChanged(callback: (settings: ExtensionSettings) => void): () => void {
    const listener = (
      changes: { [key: string]: chrome.storage.StorageChange },
      areaName: chrome.storage.AreaName
    ) => {
      if (areaName !== "sync" || !changes[STORAGE_KEY]) {
        return;
      }
      const newValue = changes[STORAGE_KEY].newValue as Partial<ExtensionSettings> | undefined;
      callback({ ...DEFAULT_SETTINGS, ...newValue });
    };
    if (chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener(listener);
    }
    return () => {
      if (chrome.storage && chrome.storage.onChanged) {
        chrome.storage.onChanged.removeListener(listener);
      }
    };
  }
}
