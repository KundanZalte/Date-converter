import { StorageHelper } from "@/storage/storage-helper";
import { Logger } from "@/utils/logger";

/**
 * MV3 service workers are ephemeral -- they can be killed and restarted at
 * any time, so this file must never hold state in module-level variables
 * that matters across restarts. Its only two jobs are:
 *  1. Seed default settings the first time the extension is installed.
 *  2. Provide a place for future cross-tab / lifecycle features to live.
 */
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === "install") {
    StorageHelper.getSettings()
      .then((settings) => StorageHelper.saveSettings(settings))
      .catch((error) => Logger.error("Failed to seed default settings.", error));
  }
});
