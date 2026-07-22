import type { FoundDate } from "@/types/timestamp";
import type { ExtensionSettings } from "@/types/settings";
import { TimezoneFormatter } from "@/converter/timezone-formatter";
import { Highlighter } from "@/ui/highlighter";
import { Logger } from "@/utils/logger";

export enum ConversionMode {
  /** Replace the on-page text with the converted time. */
  REPLACE = "replace",
  /** Leave the on-page text untouched; only attach hover/tooltip behavior. */
  TOOLTIP_ONLY = "tooltip_only",
}

const TOKEN_CLASS = "ttz-token";
const REPLACED_CLASS = "ttz-token--replaced";

/**
 * Turns a plain Text node plus its detected dates into a DocumentFragment of
 * interactive `<span class="ttz-token">` tokens, and can later undo that
 * change. Every mutation is non-destructive: the original raw text always
 * lives in `data-ttz-original`, so `restore()` can put it back verbatim.
 */
export class Converter {
  /**
   * Replaces `textNode` in the DOM with a fragment built from `foundDates`.
   * Returns the parent element that now holds the tokens (for the caller to
   * remember for later restoration), or null if the node had no parent.
   */
  static convert(
    textNode: Text,
    foundDates: FoundDate[],
    settings: ExtensionSettings,
    mode: ConversionMode
  ): Node | null {
    const parent = textNode.parentNode;
    if (!parent || foundDates.length === 0) {
      return null;
    }

    try {
      const text = textNode.nodeValue ?? "";
      const fragment = document.createDocumentFragment();
      let cursor = 0;

      for (const found of foundDates) {
        if (found.index < cursor) {
          // Overlap slipped through somehow; skip defensively.
          continue;
        }
        if (found.index > cursor) {
          fragment.appendChild(document.createTextNode(text.slice(cursor, found.index)));
        }

        fragment.appendChild(Converter.buildToken(found, settings, mode));
        cursor = found.index + found.length;
      }

      if (cursor < text.length) {
        fragment.appendChild(document.createTextNode(text.slice(cursor)));
      }

      parent.replaceChild(fragment, textNode);
      return parent;
    } catch (error) {
      Logger.error("Failed to convert text node, leaving it untouched.", error);
      return null;
    }
  }

  private static buildToken(found: FoundDate, settings: ExtensionSettings, mode: ConversionMode): HTMLElement {
    const span = document.createElement("span");
    span.className = TOKEN_CLASS;
    span.tabIndex = 0;
    span.setAttribute("role", "time");
    span.dataset.ttzOriginal = found.raw;
    span.dataset.ttzIso = found.date.toISOString();

    if (mode === ConversionMode.REPLACE) {
      span.classList.add(REPLACED_CLASS);
      span.textContent = TimezoneFormatter.formatForDisplay(found.date, settings);
      span.setAttribute("aria-label", `${found.raw} converted, hover for details`);
      Highlighter.pulse(span, settings.highlightEnabled && settings.animationEnabled);
    } else {
      span.textContent = found.raw;
      span.setAttribute("aria-label", `${found.raw}, hover for time zone details`);
    }

    return span;
  }

  /**
   * Reverts every `.ttz-token` inside `container` back to its original raw
   * text, then normalizes so adjacent text nodes merge back together.
   */
  static restore(container: Node): void {
    if (!(container instanceof Element) && !(container instanceof Document)) {
      return;
    }

    try {
      const tokens = container.querySelectorAll<HTMLElement>(`.${TOKEN_CLASS}`);
      tokens.forEach((token) => {
        const original = token.dataset.ttzOriginal ?? token.textContent ?? "";
        const textNode = document.createTextNode(original);
        token.parentNode?.replaceChild(textNode, token);
      });
      container.normalize();
    } catch (error) {
      Logger.error("Failed to restore container, some tokens may remain.", error);
    }
  }
}
