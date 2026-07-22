import { Message, MessageAction, TabState } from "@/types/messaging";
import type { ExtensionSettings } from "@/types/settings";
import { StorageHelper } from "@/storage/storage-helper";
import { DomScanner } from "@/dom/dom-scanner";
import { MutationWatcher } from "@/dom/mutation-watcher";
import { ParserHelper } from "@/parsers/parser-helper";
import { Converter, ConversionMode } from "@/converter/converter";
import { Tooltip } from "@/ui/tooltip";
import { Logger } from "@/utils/logger";

/**
 * Orchestrates the whole content-script lifecycle for one page:
 *  - initial (optional) auto-convert based on whitelist
 *  - "Convert Page" / "Restore" triggered from the popup
 *  - "Hover Mode" (tooltip-only, non-destructive) triggered independently
 *  - watching for dynamically loaded content (SPA / infinite scroll pages)
 *
 * Kept intentionally as the single class that *wires together* the small,
 * single-purpose collaborators (DomScanner, ParserHelper, Converter,
 * Tooltip, StorageHelper) rather than doing their work itself.
 */
class ContentScript {
  private settings: ExtensionSettings | null = null;
  private tooltip: Tooltip | null = null;
  private mutationWatcher: MutationWatcher | null = null;

  /** Parents of every span currently on the page, so restore() can find them again. */
  private readonly modifiedContainers = new Set<Node>();

  private isConverted = false;
  private hoverModeEnabled = false;
  private unsubscribeSettings: (() => void) | null = null;

  constructor() {
    this.init().catch((error) => Logger.error("Initialization failed.", error));
  }

  private async init(): Promise<void> {
    this.settings = await StorageHelper.getSettings();

    chrome.runtime.onMessage.addListener(this.handleMessage);
    this.unsubscribeSettings = StorageHelper.onSettingsChanged((updated) => {
      this.settings = updated;
      this.tooltip?.updateSettings(updated);
    });

    if (this.settings.autoConvert && this.isWhitelisted(this.settings)) {
      this.convertPage();
    }

    // Best-effort cleanup if the page is being torn down/navigated away from
    // (content scripts don't get an explicit "destroy" hook otherwise).
    window.addEventListener("pagehide", () => {
      this.unsubscribeSettings?.();
      this.mutationWatcher?.disconnect();
      this.tooltip?.destroy();
    });
  }

  private isWhitelisted(settings: ExtensionSettings): boolean {
    return settings.whitelist.some((entry) => entry && location.hostname.includes(entry));
  }

  private handleMessage = (
    message: Message,
    _sender: chrome.runtime.MessageSender,
    sendResponse: (response?: TabState) => void
  ): boolean | undefined => {
    switch (message.action) {
      case MessageAction.CONVERT_PAGE:
        this.convertPage();
        sendResponse(this.currentState());
        return true;
      case MessageAction.RESTORE_PAGE:
        this.restorePage();
        sendResponse(this.currentState());
        return true;
      case MessageAction.TOGGLE_HOVER_MODE: {
        const enabled = Boolean((message.payload as { enabled?: boolean } | undefined)?.enabled);
        this.toggleHoverMode(enabled);
        sendResponse(this.currentState());
        return true;
      }
      case MessageAction.GET_STATE:
        sendResponse(this.currentState());
        return true;
      default:
        return undefined;
    }
  };

  private currentState(): TabState {
    return {
      isConverted: this.isConverted,
      hoverModeEnabled: this.hoverModeEnabled,
      timestampsFound: this.getTimestampCount(),
    };
  }

  private getTimestampCount(): number {
    let count = 0;
    for (const container of this.modifiedContainers) {
      if (container instanceof Element || container instanceof Document) {
        count += container.querySelectorAll(".ttz-token").length;
      }
    }
    return count;
  }

  private convertPage(): void {
    if (!this.settings) return;

    // If hover-mode had already wrapped tokens in TOOLTIP_ONLY mode (raw
    // text, no replacement), undo that first so we start from clean text
    // nodes -- otherwise those tokens would never get their display text
    // replaced by the scan below.
    if (!this.isConverted && this.modifiedContainers.size > 0) {
      for (const container of this.modifiedContainers) {
        Converter.restore(container);
      }
      this.modifiedContainers.clear();
    }

    this.processNodes(DomScanner.findTextNodes(document.body), ConversionMode.REPLACE);
    this.isConverted = true;

    if (!this.mutationWatcher) {
      this.mutationWatcher = new MutationWatcher((nodes) => this.handleNewNodes(nodes));
    }
    this.mutationWatcher.observe(document.body);
  }

  private restorePage(): void {
    for (const container of this.modifiedContainers) {
      Converter.restore(container);
    }
    this.modifiedContainers.clear();
    this.isConverted = false;
    this.mutationWatcher?.disconnect();
    this.mutationWatcher = null;

    // If hover mode is still switched on, keep it working by re-wrapping
    // timestamps non-destructively (raw text, tooltip only).
    if (this.hoverModeEnabled) {
      this.processNodes(DomScanner.findTextNodes(document.body), ConversionMode.TOOLTIP_ONLY);
      this.mutationWatcher = new MutationWatcher((nodes) => this.handleNewNodes(nodes));
      this.mutationWatcher.observe(document.body);
    }
  }

  private toggleHoverMode(enabled: boolean): void {
    if (!this.settings) return;
    this.hoverModeEnabled = enabled;

    if (enabled) {
      if (!this.tooltip) {
        this.tooltip = new Tooltip({ ...this.settings, tooltipEnabled: true });
      }
      // Hover mode works even without a full page conversion: wrap
      // timestamps in tokens (without changing their displayed text) so the
      // tooltip has something to attach to.
      if (!this.isConverted) {
        this.processNodes(DomScanner.findTextNodes(document.body), ConversionMode.TOOLTIP_ONLY);
        if (!this.mutationWatcher) {
          this.mutationWatcher = new MutationWatcher((nodes) => this.handleNewNodes(nodes));
        }
        this.mutationWatcher.observe(document.body);
      }
    } else {
      this.tooltip?.destroy();
      this.tooltip = null;
    }
  }

  private handleNewNodes(nodes: Node[]): void {
    if (!this.settings || (!this.isConverted && !this.hoverModeEnabled)) {
      return;
    }
    const mode = this.isConverted ? ConversionMode.REPLACE : ConversionMode.TOOLTIP_ONLY;
    const textNodes: Text[] = [];
    for (const node of nodes) {
      textNodes.push(...DomScanner.findTextNodes(node));
    }
    if (textNodes.length > 0) {
      this.processNodes(textNodes, mode);
    }
  }

  private processNodes(textNodes: Text[], mode: ConversionMode): void {
    if (!this.settings) return;
    const settings = this.settings;

    for (const textNode of textNodes) {
      try {
        const foundDates = ParserHelper.findAllDates(textNode.nodeValue ?? "");
        if (foundDates.length === 0) {
          continue;
        }
        const parent = Converter.convert(textNode, foundDates, settings, mode);
        if (parent) {
          this.modifiedContainers.add(parent);
        }
      } catch (error) {
        // Never let one bad node abort the whole scan (requirement: never crash).
        Logger.error("Skipping a node after conversion error.", error);
      }
    }
  }
}

new ContentScript();
