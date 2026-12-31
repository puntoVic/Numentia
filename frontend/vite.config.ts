/// <reference types="node" />
/// <reference types="vitest/config" />
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// En local, Vite reenvía /api y /health a la API .NET: sin CORS y con la misma URL que en producción.
const apiLocal = 'http://localhost:5100';

/**
 * La huella de un archivo tal como sale de la compilación. Durante unos segundos de cada despliegue, Cloudflare puede dar
 * el service worker nuevo con otros archivos de la versión anterior, o la página de inicio en lugar de uno que aún no
 * tiene. Con la huella, el navegador no guarda lo que no es: sigue con la versión que tiene y lo intenta la próxima vez.
 */
async function huella(archivo: string): Promise<string> {
  const contenido = await readFile(new URL(`dist/${archivo}`, import.meta.url));
  return `sha256-${createHash('sha256').update(contenido).digest('base64')}`;
}

const hayCuentas = (command: string) => command === 'serve' || process.env.VITE_CUENTAS === 'si';

/** Lo dicen la bienvenida, el enlace al mandarlo por mensaje y la app instalada: en los tres sitios, lo mismo. */
const gratis = (command: string) =>
  hayCuentas(command) ? 'Gratis, sin anuncios y sin obligación de crear cuenta' : 'Gratis, sin cuentas ni anuncios';

export default defineConfig(({ command }) => ({
  // Escrito como `true` o `false` en el código, para que al compilar sin cuentas sus pantallas no lleguen a los archivos.
  define: { __HAY_CUENTAS__: hayCuentas(command), 'import.meta.env.GRATIS': JSON.stringify(gratis(command)) },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // Los iconos ya están en globPatterns: repetidos, irían sin huella.
      includeManifestIcons: false,
      manifest: {
        name: 'Numentia',
        short_name: 'Numentia',
        description: `Cálculo mental en juegos cortos, para niñas y niños de 6 a 8 años. ${gratis(command)}.`,
        lang: 'es',
        start_url: '/',
        display: 'fullscreen',
        orientation: 'any',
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
        // La imagen del enlace es para quien recibe el mensaje: la app no la usa.
        globIgnores: ['compartir.png'],
        // También como revisión: así se piden siempre a la red, y no a lo que el navegador guardó por su cuenta.
        manifestTransforms: [
          async (archivos) => ({
            manifest: await Promise.all(
              archivos.map(async (archivo) => {
                const integrity = await huella(archivo.url);
                return { ...archivo, integrity, revision: integrity };
              }),
            ),
          }),
        ],
        // Los problemas no se guardan: el motor los genera nuevos en cada petición.
        navigateFallbackDenylist: [/^\/api\//, /^\/health/],
      },
    }),
  ],
  server: {
    proxy: {
      '/api': apiLocal,
      '/health': apiLocal,
    },
  },
  test: {
    environment: 'node',
  },
}));
