import { defineConfig } from "vitest/config";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import wasm from "vite-plugin-wasm";
import topLevelAwait from "vite-plugin-top-level-await";
import { playwright } from "@vitest/browser-playwright";

// Vitest in a real chromium so the WASM engine, IndexedDB, and
// DOMParser all behave like production. Same plugins as vite.config.ts
// so wasm-pack output and top-level await both work.
export default defineConfig({
  plugins: [svelte(), wasm(), topLevelAwait()],
  test: {
    include: ["src/**/*.test.ts"],
    setupFiles: ["./src/test-setup.ts"],
    testTimeout: 10_000,
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{ browser: "chromium" }],
      // Reuse the cell's data-cell-id for getByTestId(...).
      locators: { testIdAttribute: "data-cell-id" },
    },
  },
});
