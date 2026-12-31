import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    testTimeout: 30_000,
    hookTimeout: 30_000,
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'test-secret-only-not-for-production-use-at-all-1234',
      RATE_LIMIT_ENABLED: 'false',
      PUBLIC_SITE_URL: 'http://localhost:3000',
    },
  },
});
