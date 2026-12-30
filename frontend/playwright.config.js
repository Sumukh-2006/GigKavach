import { readFileSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

// Uses the login saved in .env by scripts/setup.sh. Run with: npm run e2e
for (const line of readFileSync('../.env', 'utf8').split('\n')) {
  const [, key, value] = line.match(/^(ADMIN_PASSWORD|DEMO_PASSWORD)=(.*)$/) || [];
  if (key) process.env[key] ||= value;
}
export default defineConfig({
  testDir: 'e2e',
  testIgnore: 'copy/**', // these change data; see playwright.copy.config.js
  outputDir: 'node_modules/.e2e',
  timeout: 60000,
  expect: { timeout: 15000 },
  workers: 3,
  fullyParallel: true,
  use: { baseURL: process.env.SITE || 'http://localhost:8080', channel: 'chrome', viewport: { width: 1360, height: 900 }, trace: 'off' },
});
