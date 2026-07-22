# Universal Timezone Converter — Chrome Extension

A production-ready Manifest V3 Chrome extension that automatically detects
timestamps on any webpage and converts them between UTC and your local
timezone. Built with TypeScript, Vite, and no UI framework.

Works out of the box on generic sites and is tuned for the tools developers
live in: Azure DevOps, Azure Portal, GitHub, Jira, ServiceNow, Jenkins,
Grafana, Kibana, Splunk, and the AWS Console.

## Features

- **Detects 8 timestamp formats**: ISO 8601 (with/without offset), a
  UTC-labelled form (`2026-07-20 10:15 UTC`), SQL datetimes, RFC 2822,
  Apache/nginx common log format, and Unix epoch in seconds or milliseconds.
- **Two ways to view converted time**:
  - **Convert Page** — replaces the on-page text with your local (or chosen)
    time, with a brief highlight animation.
  - **Hover Mode** — leaves the page untouched and shows a floating tooltip
    with UTC, local time, relative time ("2 hours ago"), timezone, Unix
    epoch, and ISO 8601, on hover or keyboard focus.
- **Non-destructive & reversible** — "Restore" puts the page back exactly as
  it was; nothing is ever permanently modified.
- **Handles dynamic content** — a debounced `MutationObserver` picks up
  timestamps in content that loads after the initial page render (SPA
  navigation, infinite scroll, live dashboards), without ever rescanning the
  whole page.
- **Fast on huge pages** — uses `TreeWalker` for DOM scanning, a single pair
  of event-delegated listeners for the tooltip (not one listener per
  timestamp), and caches parsed results per text run.
- **Accessible** — tokens are keyboard-focusable, the tooltip has
  `role="tooltip"` and responds to `Escape`/focus/blur, and colors meet
  reasonable contrast for a dark UI.
- **Configurable** via an options page: preferred timezone (or just use the
  browser's), 12/24-hour format, auto-convert whitelist, tooltip/relative
  time/highlight/animation toggles.

## Project structure

```
public/
  manifest.json          # MV3 manifest (paths match Vite's dist/ output)
  assets/
    icon16.png, icon48.png, icon128.png
    tooltip.css           # static CSS injected by the content script
    highlighter.css        # static CSS injected by the content script
src/
  background/index.ts     # MV3 service worker (installs default settings)
  content/index.ts         # orchestrates scan -> convert -> restore -> watch
  converter/
    converter.ts            # wraps/unwraps timestamps in interactive spans
    timezone-formatter.ts     # date-fns / date-fns-tz formatting helpers
  dom/
    dom-scanner.ts           # TreeWalker-based text node discovery
    mutation-watcher.ts       # debounced MutationObserver wrapper
  parsers/
    parser-helper.ts          # runs every parser, resolves overlaps
    formats/                   # one small parser class per timestamp format
  popup/                    # popup UI (Convert Page / Restore / Hover Mode)
  options/                  # settings page
  storage/storage-helper.ts # chrome.storage.sync wrapper
  types/                    # shared TypeScript interfaces & enums
  ui/
    tooltip.ts               # floating hover tooltip (event-delegated)
    highlighter.ts            # brief highlight-pulse animation helper
  utils/                    # debounce, logger, relative-time formatting
tsconfig.json
vite.config.ts           # builds popup.html, options.html, background (ES modules)
vite.content.config.ts    # builds the content script alone (IIFE, no shared chunks)
package.json
```

## How conversion works, in brief

1. **Scan** — `DomScanner` walks the DOM with a `TreeWalker`, skipping
   `<script>`, `<style>`, `<textarea>`, `<input>`, Monaco/Ace code editors,
   and anything `contenteditable`.
2. **Detect** — `ParserHelper` runs every format parser's regex over each
   text run. When two formats match overlapping text (e.g. a UTC-labelled
   timestamp also matches the plain SQL-date pattern), the longer, more
   specific match wins.
3. **Convert** — `Converter` splits the text node into a `DocumentFragment`
   of plain text plus `<span class="ttz-token">` elements, one per detected
   date, and swaps it into the DOM in a single operation. The original text
   always stays in `data-ttz-original` on the span, so restoring is exact.
4. **Restore** — finds every `.ttz-token` inside the previously-touched
   parent elements, swaps each back to a plain text node with its original
   content, and normalizes the DOM.
5. **Stay current** — a debounced `MutationObserver` repeats steps 1–3 for
   any newly added nodes only (never the whole page again).

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org/) v18 or later
- npm

### Build

```bash
npm install
npm run build      # production build -> dist/ (runs two Vite passes, see below)
npm run typecheck   # tsc --noEmit
```

`npm run build` runs two Vite configs in sequence:

1. `vite.config.ts` — builds `popup.html`, `options.html`, and the background
   service worker as ES modules (Chrome fully supports `import`/`export` in
   a `"type": "module"` service worker and in module `<script>` tags).
2. `vite.content.config.ts` — builds the content script **alone**, as a
   single self-contained IIFE bundle with no shared chunks.

The content script needs its own pass because `manifest.json`'s
`content_scripts` entries are always injected as classic (non-module)
scripts — there's no manifest key to mark a content script as an ES module
the way `background.type: "module"` does for the service worker. If
`content.js` were bundled as ES module output (Vite's default, which is what
you'd get building everything in one pass), it would contain top-level
`import`/`export` statements, Chrome would throw a `SyntaxError` the instant
it injects the file, and the content script would never run at all — with
no visible error in the popup beyond "Couldn't connect to this page," even
after reloading the tab, because the bug is in the bundle rather than
anything page-specific.

`npm run dev` (plain `vite`) only serves the popup/options pages for quick
iteration; it doesn't rebuild the content script. Use `npm run build` and
reload the unpacked extension to test content-script changes.

### Install in Chrome

1. Open `chrome://extensions`.
2. Enable **Developer mode** (top right).
3. Click **Load unpacked**.
4. Select the `dist/` folder produced by `npm run build`.

The toolbar icon opens the popup: **Convert Page**, **Hover Mode**, and a
link to **Settings**. Auto-convert (configured in Settings) will kick in on
its own for whitelisted sites next time you load a matching page.

## Troubleshooting

**Popup says "Couldn't connect to this page" even after reloading the tab.**
This almost always means the content script never started running, not that
this particular page is somehow special. Check, in order:

1. Did you run `npm run build` (not just `vite build`)? A plain `vite build`
   only runs the first config and won't produce a working `dist/js/content.js`
   — see the build notes above.
2. Open DevTools on the affected page (`F12` → **Console**) and look for a
   red `Uncaught SyntaxError` pointing at `content.js`. That means the file
   contains `import`/`export` statements Chrome can't run as a classic
   script — rebuild with `npm run build:content` and reload the unpacked
   extension in `chrome://extensions`.
3. Confirm the extension was actually reloaded after rebuilding: `chrome://extensions`
   → the refresh icon on the extension's card. Rebuilding `dist/` does not
   automatically reload an already-installed unpacked extension.
4. Pages Chrome never allows content scripts on regardless — `chrome://`,
   `chrome-extension://`, the Chrome Web Store, and most PDF viewers — will
   correctly show this message; that's expected, not a bug.

## Known limitations

- Unix timestamp detection is heuristic (bounded to the year 2000–2100
  range) since a bare 10 or 13-digit number is ambiguous; it can occasionally
  false-positive on unrelated numeric IDs.
- Bare SQL-style timestamps with no explicit zone are assumed to be UTC,
  which matches common logging/database conventions but isn't guaranteed.
- The architecture (one parser class per format, a single `ParserHelper`
  registry) is intentionally set up so new formats, or future features like
  calendar/Slack/Teams integration, are additive rather than requiring
  changes to existing code.
