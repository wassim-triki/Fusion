/// <reference types="vitest/config" />
import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { fastTests } from "../../vitest.shared";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      {
        find: /^@\/components\/ui\/(.*)$/,
        replacement: path.resolve(
          __dirname,
          "../../packages/ds/src/components/ui/$1",
        ),
      },
      { find: /^@\/(.*)$/, replacement: path.resolve(__dirname, "./src/$1") },
    ],
  },
  test: {
    ...fastTests("@repo/ds"),
    globals: true,
    // Pure .ts tests run in node with no catalogues; components get a DOM and English by default.
    projects: [
      { extends: true, test: { name: "node", environment: "node", include: ["src/**/*.test.ts"] } },
      {
        extends: true,
        test: { name: "dom", environment: "happy-dom", include: ["src/**/*.test.tsx"], setupFiles: ["./src/test/setup.ts"] },
      },
    ],
  },
});
