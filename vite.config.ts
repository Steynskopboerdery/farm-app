import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
// The host sets the GitHub commit being built (Cloudflare: WORKERS_CI_COMMIT_SHA, Netlify: COMMIT_REF); shown in the app so we can tell which version is live.
const commit = (process.env.WORKERS_CI_COMMIT_SHA ?? process.env.CF_PAGES_COMMIT_SHA ?? process.env.COMMIT_REF ?? 'local').slice(0, 7)
// Release number from package.json (major.minor; minor follows the What's new tour version), then the commit.
const release = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version.split('.').slice(0, 2).join('.')
const version = `${release} · ${commit}`

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(version) },
  server: { port: 3000 },
  preview: { port: 3000 },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // registered in src/main.tsx so updates load straight away
      includeAssets: ['icon.svg', 'apple-touch-icon.png', 'hero-default.svg'],
      manifest: {
        name: 'FarmPlans',
        short_name: 'FarmPlans',
        description: 'Fields, crops, livestock and sales for the farm',
        lang: 'en-ZA',
        theme_color: '#1f5f2e',
        background_color: '#f3f1ea',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // A new version takes over as soon as it has downloaded (set explicitly: with
        // injectRegister: false the plugin no longer sets these for autoUpdate).
        skipWaiting: true,
        clientsClaim: true,
        // Phone notifications (public/push-sw.js).
        importScripts: ['push-sw.js'],
        // The app itself always opens offline. Farm data read recently is kept for offline viewing.
        // Satellite tiles are not stored by the app (Esri terms); the browser's normal cache still applies.
        navigateFallback: '/index.html',
        // The text reader (several MB) is not installed with the app; it is kept after its first use instead.
        globIgnores: ['tesseract/**'],
        runtimeCaching: [
          {
            // How to use pictures: downloaded when a guide is opened, then kept for offline.
            urlPattern: ({ url }) => url.pathname.startsWith('/help/') && url.pathname.endsWith('.webp'),
            handler: 'CacheFirst',
            options: { cacheName: 'help-pictures', expiration: { maxEntries: 120 } },
          },
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/tesseract/'),
            handler: 'CacheFirst',
            options: { cacheName: 'text-reader', expiration: { maxEntries: 10 } },
          },
          {
            urlPattern: ({ url, request }) => url.hostname.endsWith('.supabase.co') && url.pathname.startsWith('/rest/v1/') && request.method === 'GET',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'supabase-api',
              networkTimeoutSeconds: 6,
              expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 14 },
            },
          },
        ],
      },
    }),
  ],
})
