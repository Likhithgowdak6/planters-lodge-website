import { defineConfig, devices } from '@playwright/test';
// BASE=http://127.0.0.1:4323 tests a copy that is already being served.
const base = process.env.BASE;
export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  workers: 4,
  timeout: 30_000,
  use: { channel: process.env.BROWSER ?? 'chrome', baseURL: base ?? 'http://127.0.0.1:4322' },
  webServer: base ? undefined : { command: 'npx astro preview --port 4322 --host 127.0.0.1', url: 'http://127.0.0.1:4322', reuseExistingServer: true },
  projects: [
    { name: 'computer', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'phone', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
  ],
});
