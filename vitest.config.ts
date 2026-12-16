import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/__tests__/**/*.test.ts'],
    testTimeout: 30000,
    hookTimeout: 30000,
    coverage: {
      provider: "v8",
      reporter: ["text-summary", "json-summary"],
      include: ['src/**/*.ts'],
      exclude: ['src/__tests__/**', 'src/scripts/**', 'src/index.ts'],
      thresholds: { lines: 57, statements: 56, functions: 55, branches: 48 },
    },
    poolOptions: {
      threads: { singleThread: true },
    },
  },
});
