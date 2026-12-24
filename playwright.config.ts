import { defineConfig, devices } from '@playwright/test';

import { declinedCookies } from './e2e/consent';

const baseURL = process.env['QA_BASE_URL'] ?? 'https://gamerecordhub-qa.web.app';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env['CI']),
  retries: process.env['CI'] ? 2 : 0,
  reporter: process.env['CI'] ? [['github'], ['html']] : 'list',
  use: {
    baseURL,
    storageState: declinedCookies(baseURL),
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium-mobile',
      use: { ...devices['Pixel 5'] },
    },
  ],
});
