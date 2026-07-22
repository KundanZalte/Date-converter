import { resolve } from 'path';
import { defineConfig } from 'vite';

/**
 * Separate build for the content script, output as a single self-contained
 * IIFE with no shared chunks.
 *
 * Why this needs its own config: manifest.json's `content_scripts` entries
 * are always injected as classic (non-module) scripts -- there is no way to
 * mark a content script as an ES module the way `background.type: "module"`
 * marks the service worker. If this file were built with Vite's default ES
 * module output (which is what you'd get bundling it alongside popup/options
 * in one pass), Chrome would inject a file containing top-level `import` /
 * `export` statements as a classic script, hit a SyntaxError immediately,
 * and the content script would silently never run -- which shows up as the
 * popup saying "Couldn't connect to this page" no matter how many times you
 * reload it, because the failure is in the bundle, not the page.
 *
 * Building it alone, single-entry, with format 'iife' guarantees Rollup
 * inlines every shared module (StorageHelper, Logger, parsers, etc.)
 * directly into this one file instead of referencing a shared chunk.
 */
export default defineConfig({
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  build: {
    outDir: resolve(__dirname, 'dist'),
    emptyOutDir: false,
    rollupOptions: {
      input: {
        content: resolve(__dirname, 'src/content/index.ts'),
      },
      output: {
        format: 'iife',
        entryFileNames: 'js/[name].js',
      },
    },
  },
});
