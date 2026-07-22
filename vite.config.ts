import { resolve } from 'path';
import { defineConfig } from 'vite';

/**
 * Main build: the popup page, the options page, and the background service
 * worker.
 *
 * The popup/options pages are loaded via <script type="module">, and the
 * service worker is declared with "type": "module" in manifest.json, so
 * Vite's default ES-module output (with code-split shared chunks) is
 * correct for all three -- Chrome resolves `import`/`export` in a module
 * service worker the same way it does in a normal module script.
 *
 * The content script is deliberately NOT built here -- see
 * vite.content.config.ts for why -- and `npm run build` chains both configs
 * rather than relying on plain `vite build`.
 */
export default defineConfig({
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  build: {
    outDir: resolve(__dirname, 'dist'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        popup: resolve(__dirname, 'src/popup/popup.html'),
        options: resolve(__dirname, 'src/options/options.html'),
        background: resolve(__dirname, 'src/background/index.ts'),
      },
      output: {
        entryFileNames: 'js/[name].js',
        chunkFileNames: 'js/[name]-[hash].js',
        assetFileNames: (assetInfo) => {
          if (assetInfo.name?.endsWith('.css')) {
            return 'css/[name]'.concat(assetInfo.name.endsWith('popup.css') || assetInfo.name.endsWith('options.css') ? '' : '-[hash]', '.css');
          }
          return 'assets/[name]-[hash].[ext]';
        },
      },
    },
  },
  test: {
    globals: true,
  },
});
