import { defineConfig, devices } from '@playwright/test';
import config from './playwright.config';

export default defineConfig(config, {
  outputDir: '.cache/playwright/compatibility',
  testMatch: /(?:e2e|compatibility)[/\\].*\.spec\.ts$/,
  workers: 4,
  projects: [
    { name: 'Chrome desktop', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
    { name: 'Edge desktop', use: { ...devices['Desktop Edge'], channel: 'msedge' } },
    { name: 'Firefox desktop', use: devices['Desktop Firefox'] },
    { name: 'WebKit desktop', use: devices['Desktop Safari'] },
    { name: 'Android Chrome emulation', use: devices['Pixel 7'] },
    { name: 'iPhone WebKit emulation', use: devices['iPhone 15'] },
  ],
});
