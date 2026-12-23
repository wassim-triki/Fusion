/// <reference types="vitest/config" />
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";
import { fastTests } from "../../vitest.shared";

export default defineConfig({
  plugins: [react()],
  resolve: {
    // Mirror the tsconfig path mapping: Core consumes UI primitives from @repo/ds via the
    // `@/components/ui/*` alias (its local components/ui was removed during the DS migration).
    // The more specific alias must come first.
    alias: [
      {
        find: /^@\/components\/ui\/(.*)$/,
        replacement: path.resolve(
          __dirname,
          "../../packages/ds/src/components/ui/$1"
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
        test: { name: "dom", environment: "happy-dom", include: ["src/**/*.test.tsx"], setupFiles: ["./src/test-setup.ts"] },
      },
    ],
  },
});
