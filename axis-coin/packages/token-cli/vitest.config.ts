import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    coverage: {
      reporter: ["text", "lcov"],
      thresholds: {
        statements: 0.95,
        branches: 0.95,
        functions: 0.95,
        lines: 0.95,
      },
    },
  },
});
