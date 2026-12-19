import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    testTimeout: 60_000,
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary"],
      include: ["src/lib/**/*.js"],
      thresholds: { lines: 98, functions: 95, branches: 78, statements: 92 },
    },

    include: ['tests/**/*.test.js'],
    environment: 'node',
  },
});
