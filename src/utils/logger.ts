/**
 * Thin console wrapper. Vite replaces `import.meta.env.DEV` with a literal
 * boolean at build time, so `npm run build` (production) strips every call
 * below to a no-op and `npm run dev` keeps them for debugging.
 */
const PREFIX = "[Timezone Converter]";

export class Logger {
  static debug(...args: unknown[]): void {
    if (import.meta.env.DEV) {
      console.debug(PREFIX, ...args);
    }
  }

  static info(...args: unknown[]): void {
    if (import.meta.env.DEV) {
      console.info(PREFIX, ...args);
    }
  }

  static warn(...args: unknown[]): void {
    if (import.meta.env.DEV) {
      console.warn(PREFIX, ...args);
    }
  }

  static error(...args: unknown[]): void {
    if (import.meta.env.DEV) {
      console.error(PREFIX, ...args);
    }
  }
}
