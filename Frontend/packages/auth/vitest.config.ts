/// <reference types="vitest/config" />
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fastTests } from "../../vitest.shared";

export default defineConfig({
  plugins: [react()],
  test: {
    ...fastTests("@repo/ds"),
    globals: true,
    // Pure .ts tests run in node with no catalogues; components get a DOM and English by default.
    projects: [
      { extends: true, test: { name: "node", environment: "node", include: ["src/**/*.test.ts"] } },
      {
        extends: true,
        test: {
          name: "dom",
          environment: "happy-dom",
          include: ["src/**/*.test.tsx"],
          setupFiles: ["./src/__tests__/setup.ts"],
        },
      },
    ],
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/__tests__/**", "src/index.ts", "src/types.ts"],
    },
  },
});
