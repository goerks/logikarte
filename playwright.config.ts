import { defineConfig, devices } from '@playwright/test';

// Zielgerät ist das iPad. Lokal (Cloud-Sitzung) läuft nur Chromium, in CI zusätzlich WebKit (Safari-Engine).
const ipad = devices['iPad Pro 11 landscape'];
const ipadPortrait = devices['iPad Pro 11'];

export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  fullyParallel: true,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: 'http://localhost:4173/logikarte/', trace: 'off', screenshot: 'only-on-failure' },
  webServer: { command: 'npm run build && npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173/logikarte/', reuseExistingServer: !process.env.CI },
  projects: [
    { name: 'ipad-quer-chromium', use: { ...ipad, browserName: 'chromium' } },
    { name: 'ipad-hoch-chromium', use: { ...ipadPortrait, browserName: 'chromium' } },
    // Playwright-WebKit unterstützt keine Service Worker; ohne Sperre meldet es zufällig Ladefehler von sw.js.
    // Offline-Tests laufen deshalb nur in Chromium.
    ...(process.env.CI ? [{ name: 'ipad-quer-webkit', use: { ...ipad, serviceWorkers: 'block' as const } }] : [])
  ]
});
