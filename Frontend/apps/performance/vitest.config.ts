/// <reference types="vitest/config" />
import { defineConfig } from "vitest/config";
import path from "path";
import { fastTests } from "../../vitest.shared";

export default defineConfig({
  // Match Next's automatic JSX runtime, so components need no React import to render under test.
  esbuild: { jsx: "automatic" },
  resolve: {
    alias: [{ find: /^@\/(.*)$/, replacement: path.resolve(__dirname, "./src/$1") }],
  },
  test: {
    ...fastTests("@repo/ds"),
    globals: true,
    // Pure .ts tests run in node with no catalogues; components get a DOM and English by default.
    projects: [
      { extends: true, test: { name: "node", environment: "node", include: ["src/**/*.test.ts"] } },
      {
        extends: true,
        test: { name: "dom", environment: "happy-dom", include: ["src/**/*.test.tsx"], setupFiles: ["./src/test-setup.ts"] },
      },
    ],
  },
});
