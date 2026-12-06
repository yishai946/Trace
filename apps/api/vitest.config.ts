import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globalSetup: ['./src/testing/testing.setup.ts'],
    // Each worker has its own database (see testing.setup.ts), so test files run at the same time.
    maxWorkers: Number(process.env.TEST_WORKERS ?? 4),
  },
});
