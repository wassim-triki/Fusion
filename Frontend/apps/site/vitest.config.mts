/// <reference types="vitest/config" />
import path from "node:path";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fastTests } from "../../vitest.shared";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  test: { ...fastTests("@repo/ds"), environment: "happy-dom", include: ["src/**/*.test.{ts,tsx}"] },
});
