import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages serves the app below /logikarte/
export default defineConfig({
  base: process.env.BASE_PATH ?? '/logikarte/',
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
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] }
    })
  ],
  test: { include: ["src/**/*.test.ts"] }
});
