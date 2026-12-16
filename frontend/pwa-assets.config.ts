import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

const naranja = '#E0601B';

// `npm run iconos` genera favicon, iconos de la PWA y el icono "maskable" de Android a partir del logo.
// Maskable y Apple con fondo naranja: así el lanzador recorta el icono sin dejar un borde blanco.
export default defineConfig({
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: naranja } },
    apple: { ...minimal2023Preset.apple, resizeOptions: { background: naranja } },
  },
  images: ['public/logo.svg'],
});
