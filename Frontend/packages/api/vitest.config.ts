import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    projects: [
      { extends: true, test: { name: "node", environment: "node", include: ["src/__tests__/**/*.test.ts"] } },
      { extends: true, test: { name: "dom", environment: "happy-dom", include: ["src/__tests__/**/*.test.tsx"] } },
    ],
  },
});
