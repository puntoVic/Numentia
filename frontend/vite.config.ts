/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// En local, Vite reenvía /api y /health al gateway .NET: sin CORS y con la misma URL que en producción.
const gatewayLocal = 'http://localhost:5100';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'logo.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Cálculo Mental',
        short_name: 'Cálculo',
        description: 'Retos de cálculo mental para primaria',
        lang: 'es',
        start_url: '/',
        display: 'fullscreen',
        orientation: 'landscape',
        background_color: '#FFF8EE',
        theme_color: '#E0601B',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Código, estilos, fuente e iconos quedan guardados en la tablet: la interfaz nunca espera a la red.
        globPatterns: ['**/*.{js,css,html,woff2,png,svg,ico}'],
        // Los problemas no se guardan: el motor los genera nuevos en cada petición.
        navigateFallbackDenylist: [/^\/api\//, /^\/health/],
      },
    }),
  ],
  server: {
    proxy: {
      '/api': gatewayLocal,
      '/health': gatewayLocal,
    },
  },
  test: {
    environment: 'node',
  },
});
