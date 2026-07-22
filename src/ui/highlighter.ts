const PULSE_CLASS = "ttz-token--pulse";
const PULSE_DURATION_MS = 1200;

/** Plays the CSS fade highlight (see highlighter.css) on a freshly converted token. */
export class Highlighter {
  static pulse(element: HTMLElement, enabled: boolean): void {
    if (!enabled) {
      return;
    }
    element.classList.add(PULSE_CLASS);
    window.setTimeout(() => {
      element.classList.remove(PULSE_CLASS);
    }, PULSE_DURATION_MS);
  }
}
