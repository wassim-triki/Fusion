/// <reference types="vitest/config" />
import path from "node:path";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fastTests } from "../../vitest.shared";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    ...fastTests("@repo/ds"),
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
