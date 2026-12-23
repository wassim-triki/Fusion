/// <reference types="vitest/config" />
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fastTests } from "../../vitest.shared";

export default defineConfig({
  plugins: [react()],
  test: {
    ...fastTests("@repo/ds"),
    globals: true,
    environment: "happy-dom",
    setupFiles: ["./src/test-setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
