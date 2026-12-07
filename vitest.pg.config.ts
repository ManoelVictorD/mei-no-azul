import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/__tests__/api.pg.test.ts'],
    testTimeout: 60000,
    hookTimeout: 60000,
    poolOptions: {
      threads: { singleThread: true },
    },
  },
});
