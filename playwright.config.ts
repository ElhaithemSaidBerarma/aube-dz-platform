import { defineConfig, devices } from '@playwright/test';

// Smoke tests (CLAUDE.md "Tests"): run against the local stack (pnpm dev:infra + api + worker + admin dev server).
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  workers: 1,
  reporter: [['list']],
  outputDir: 'var/test-results',
  use: {
    baseURL: process.env.PUBLIC_BASE ?? 'http://localhost:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'mobile-360', use: { ...devices['Pixel 5'], viewport: { width: 360, height: 780 } }, testMatch: /public\..*spec\.ts/ },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } }, testMatch: /admin\..*spec\.ts/ },
  ],
});
