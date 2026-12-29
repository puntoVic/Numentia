import '@fontsource/andika/latin-400.css';
import '@fontsource/andika/latin-700.css';
import './estilos/global.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { reconocerNivelesAnteriores } from './progreso/recompensasLocal';
import { escucharInstalacion } from './pwa/instalacion';

const raiz = document.getElementById('raiz');
if (!raiz) {
  throw new Error('Falta el elemento #raiz en index.html');
}

reconocerNivelesAnteriores();
escucharInstalacion();

createRoot(raiz).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
