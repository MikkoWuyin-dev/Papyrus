import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // Makes Papyrus installable and lets it open with no connection.
    // The service worker keeps a copy of every file the app is built from
    // (code, styles, fonts, icons). Your books live in IndexedDB on the
    // device already, so they need nothing from the network.
    VitePWA({
      // 'prompt': a new version waits until you tap Update, so the page
      // never reloads under you while you read.
      registerType: 'prompt',
      // The icons are already picked up by globPatterns below.
      includeManifestIcons: false,
      manifest: {
        name: 'Papyrus',
        short_name: 'Papyrus',
        description: 'A calm EPUB reader. Your books stay on your device.',
        lang: 'en',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        theme_color: '#0e0d0b',
        background_color: '#0e0d0b',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Everything the app needs, fonts included. js, css and html must be
        // listed here because setting this replaces the default list.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        // The main bundle is about 0.75 MB today. Headroom so it can grow
        // without quietly dropping out of the offline copy (the 2 MB default).
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        // Every screen is index.html (the rest is after the #), so any
        // address opens offline.
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
