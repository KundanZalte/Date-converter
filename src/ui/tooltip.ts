import type { ExtensionSettings } from "@/types/settings";
import { TimezoneFormatter, resolveTargetTimezone, timezoneAbbreviation } from "@/converter/timezone-formatter";
import { RelativeTimeFormatter } from "@/utils/relative-time";
import { Logger } from "@/utils/logger";

const TOOLTIP_CLASS = "ttz-tooltip";
const VISIBLE_CLASS = "ttz-tooltip--visible";
const LIGHT_CLASS = "ttz-tooltip--light";
const TOKEN_SELECTOR = ".ttz-token";
const VIEWPORT_MARGIN = 8;
const POINTER_OFFSET = 14;

/**
 * Renders a single floating tooltip element and repositions/refills it as
 * the user hovers (or tab-focuses, for keyboard users) over any `.ttz-token`
 * span on the page. Uses event delegation on `document` instead of one
 * listener per token, which is what keeps this cheap on pages with
 * thousands of detected timestamps.
 */
export class Tooltip {
  private el: HTMLElement | null = null;
  private settings: ExtensionSettings;
  private activeTarget: HTMLElement | null = null;
  private hideTimer: ReturnType<typeof setTimeout> | undefined;

  private readonly onPointerOver = (event: MouseEvent) => this.handleEnter(event.target, event.clientX, event.clientY);
  private readonly onPointerMove = (event: MouseEvent) => this.handleMove(event.target, event.clientX, event.clientY);
  private readonly onPointerOut = (event: MouseEvent) => this.handleLeave(event.target, event.relatedTarget);
  private readonly onFocusIn = (event: FocusEvent) => this.handleEnter(event.target, null, null);
  private readonly onFocusOut = (event: FocusEvent) => this.handleLeave(event.target);
  private readonly onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      this.hide();
    }
  };

  constructor(settings: ExtensionSettings) {
    this.settings = settings;
    this.attach();
  }

  updateSettings(settings: ExtensionSettings): void {
    this.settings = settings;
  }

  private attach(): void {
    document.addEventListener("mouseover", this.onPointerOver, true);
    document.addEventListener("mousemove", this.onPointerMove, true);
    document.addEventListener("mouseout", this.onPointerOut, true);
    document.addEventListener("focusin", this.onFocusIn, true);
    document.addEventListener("focusout", this.onFocusOut, true);
    document.addEventListener("keydown", this.onKeyDown, true);
  }

  private detach(): void {
    document.removeEventListener("mouseover", this.onPointerOver, true);
    document.removeEventListener("mousemove", this.onPointerMove, true);
    document.removeEventListener("mouseout", this.onPointerOut, true);
    document.removeEventListener("focusin", this.onFocusIn, true);
    document.removeEventListener("focusout", this.onFocusOut, true);
    document.removeEventListener("keydown", this.onKeyDown, true);
  }

  destroy(): void {
    this.detach();
    if (this.hideTimer) clearTimeout(this.hideTimer);
    this.el?.remove();
    this.el = null;
    this.activeTarget = null;
  }

  private resolveToken(target: EventTarget | null): HTMLElement | null {
    if (!(target instanceof Element)) {
      return null;
    }
    return target.closest(TOKEN_SELECTOR);
  }

  private handleEnter(target: EventTarget | null, x: number | null, y: number | null): void {
    if (target instanceof Element && this.el?.contains(target)) {
      if (this.hideTimer) clearTimeout(this.hideTimer);
      return;
    }
    if (!this.settings.tooltipEnabled) {
      return;
    }
    const token = this.resolveToken(target);
    if (!token) {
      return;
    }
    this.activeTarget = token;
    if (this.hideTimer) clearTimeout(this.hideTimer);
    this.show(token, x, y);
  }

  private handleMove(target: EventTarget | null, x: number, y: number): void {
    const token = this.resolveToken(target);
    if (token && token === this.activeTarget) {
      this.position(x, y);
    }
  }

  private handleLeave(target: EventTarget | null, relatedTarget: EventTarget | null = null): void {
    if (relatedTarget instanceof Element && relatedTarget.closest(`#${this.el?.id ?? ""}`)) {
      return;
    }
    if (target instanceof Element && this.el?.contains(target)) {
      this.hide();
      return;
    }
    const token = this.resolveToken(target);
    if (token && token === this.activeTarget) {
      this.hideTimer = setTimeout(() => this.hide(), 80);
    }
  }

  private ensureElement(): HTMLElement {
    if (this.el) {
      return this.el;
    }
    const el = document.createElement("div");
    el.className = TOOLTIP_CLASS;
    el.setAttribute("role", "tooltip");
    el.id = "ttz-tooltip-root";
    (document.body ?? document.documentElement).appendChild(el);
    this.el = el;
    return el;
  }

  private show(token: HTMLElement, x: number | null, y: number | null): void {
    try {
      const iso = token.dataset.ttzIso;
      if (!iso) {
        return;
      }
      const date = new Date(iso);
      if (Number.isNaN(date.getTime())) {
        return;
      }

      const el = this.ensureElement();
      el.classList.toggle(LIGHT_CLASS, !this.settings.darkTooltip);
      el.innerHTML = this.buildContent(date);
      const copyButton = el.querySelector<HTMLButtonElement>("[data-ttz-copy]");
      copyButton?.addEventListener("click", () => {
        this.copyDetails(date, copyButton);
      });
      token.setAttribute("aria-describedby", el.id);

      const rect = token.getBoundingClientRect();
      const anchorX = x ?? rect.left + rect.width / 2;
      const anchorY = y ?? rect.top;
      this.position(anchorX, anchorY);

      // Force layout before adding the visible class so the CSS transition plays.
      requestAnimationFrame(() => el.classList.add(VISIBLE_CLASS));
    } catch (error) {
      Logger.error("Failed to render tooltip.", error);
    }
  }

  private buildContent(date: Date): string {
    const rows: Array<[string, string]> = [
      ["UTC", TimezoneFormatter.formatUtc(date, this.settings.dateFormat)],
      ["Local", TimezoneFormatter.formatForDisplay(date, this.settings)],
    ];

    if (this.settings.relativeTimeEnabled) {
      rows.push(["Relative", RelativeTimeFormatter.format(date)]);
    }

    const zone = resolveTargetTimezone(this.settings);
    rows.push(["Timezone", `${zone} (${timezoneAbbreviation(date, zone)})`]);
    rows.push(["Unix epoch", TimezoneFormatter.toUnixEpoch(date)]);
    rows.push(["ISO 8601", TimezoneFormatter.toIso(date)]);

    const details = rows.map(
      ([label, value]) =>
        `<div class="ttz-tooltip__row"><span class="ttz-tooltip__label">${label}</span><span class="ttz-tooltip__value">${escapeHtml(
          value
        )}</span></div>`
    );
    return `<div class="ttz-tooltip__header"><span>Timestamp details</span><button type="button" data-ttz-copy>Copy all</button></div>${details.join("")}`;
  }

  private async copyDetails(date: Date, button: HTMLButtonElement): Promise<void> {
    const zone = resolveTargetTimezone(this.settings);
    const utc = TimezoneFormatter.formatUtc(date, this.settings.dateFormat);
    const local = TimezoneFormatter.formatForDisplay(date, this.settings);
    const relative = RelativeTimeFormatter.format(date);
    const unix = TimezoneFormatter.toUnixEpoch(date);
    const iso = TimezoneFormatter.toIso(date);
    const details = `UTC: ${utc}\n${zone}: ${local}\nRelative: ${relative}\nUnix: ${unix}\nISO 8601: ${iso}`;

    try {
      await navigator.clipboard.writeText(details);
      button.textContent = "Copied";
      setTimeout(() => {
        button.textContent = "Copy all";
      }, 1200);
    } catch (error) {
      Logger.error("Could not copy timestamp details.", error);
      button.textContent = "Copy failed";
    }
  }

  private position(x: number, y: number): void {
    const el = this.el;
    if (!el) return;

    let left = x + POINTER_OFFSET;
    let top = y + POINTER_OFFSET;

    const rect = el.getBoundingClientRect();
    const maxLeft = window.innerWidth - rect.width - VIEWPORT_MARGIN;
    const maxTop = window.innerHeight - rect.height - VIEWPORT_MARGIN;

    if (left > maxLeft) left = Math.max(VIEWPORT_MARGIN, x - rect.width - POINTER_OFFSET);
    if (top > maxTop) top = Math.max(VIEWPORT_MARGIN, y - rect.height - POINTER_OFFSET);
    left = Math.max(VIEWPORT_MARGIN, Math.min(left, window.innerWidth - VIEWPORT_MARGIN));
    top = Math.max(VIEWPORT_MARGIN, Math.min(top, window.innerHeight - VIEWPORT_MARGIN));

    el.style.transform = `translate(${left}px, ${top}px)`;
    el.style.left = "0";
    el.style.top = "0";
  }

  private hide(): void {
    this.el?.classList.remove(VISIBLE_CLASS);
    this.activeTarget = null;
  }
}

function escapeHtml(value: string): string {
  const div = document.createElement("div");
  div.textContent = value;
  return div.innerHTML;
}
