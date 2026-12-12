import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { execSync } from 'node:child_process';

// Stand für die Anzeige auf der Weltkarte: Datum und Commit, damit man sieht, ob die neue Version geladen ist
const commit = (() => { try { return execSync('git rev-parse --short HEAD').toString().trim(); } catch { return 'lokal'; } })();
const stand = `${new Date().toLocaleDateString('de-CH', { timeZone: 'Europe/Zurich' })} · ${commit}`;

// GitHub Pages serves the app below /logikarte/
export default defineConfig({
  base: process.env.BASE_PATH ?? '/logikarte/',
  define: { __STAND__: JSON.stringify(stand) },
  plugins: [
    preact(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // Registrierung in src/main.tsx, mit Fehlerbehandlung
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Logikarte',
        short_name: 'Logikarte',
        description: 'Programmieren mit Karten: legen, fotografieren, zuschauen.',
        lang: 'de-CH',
        theme_color: '#ffd23f',
        background_color: '#fffdf7',
        display: 'standalone',
        orientation: 'any',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      // Neue Version sofort übernehmen: ohne skipWaiting wartet der neue Service Worker, bis alle Fenster zu sind
      // (auf dem iPad praktisch nie). registerSW lädt die Seite danach selbst neu.
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'], skipWaiting: true, clientsClaim: true, cleanupOutdatedCaches: true }
    })
  ],
  test: { include: ["src/**/*.test.ts"] }
});
