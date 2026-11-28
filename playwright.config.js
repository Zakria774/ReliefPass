import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './test/browser',
  timeout: 60000,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:5173',
    headless: true,
    viewport: { width: 1440, height: 1100 },
    launchOptions: { args: ['--no-sandbox'], ...(process.env.RELIEFPASS_CHROMIUM ? { executablePath: process.env.RELIEFPASS_CHROMIUM } : {}) }
  },
  webServer: {
    command: 'node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5173',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: !process.env.CI
  }
});
