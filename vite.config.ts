import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Dayslip',
        short_name: 'Dayslip',
        description: "Dump it. We'll plan it. A day planner that plans for you.",
        start_url: '/',
        display: 'standalone',
        background_color: '#E7ECEF',
        theme_color: '#E7ECEF',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,png,svg}'],
        navigateFallbackDenylist: [/^\/ar(\/|$)/],
      },
    }),
  ],
  build: {
    rollupOptions: { input: { main: 'index.html', ar: 'ar/index.html' } },
  },
  test: { include: ['src/**/*.test.ts'] },
});
