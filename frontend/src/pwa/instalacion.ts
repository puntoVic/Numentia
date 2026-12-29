import { useSyncExternalStore } from 'react';

// Instalar la app. Algunos navegadores avisan de que se puede y dejan pedirlo con un botón. En los demás hay que explicarlo,
// y los menús cambian con el dispositivo.

/** Los que tienen sus propios pasos. */
export type Guia = 'android' | 'samsung' | 'iphone' | 'ipad' | 'computadora';

export interface Equipo {
  guia: Guia;
  /** Como se nombra en los textos: «esta tablet». */
  esto: string;
  /** El enlace se abrió dentro de otra aplicación, como Facebook: ahí no se instala, y lo guardado no dura. */
  dentroDeOtraApp: boolean;
}

export interface Pistas {
  agente: string;
  /** Cuántos dedos distingue la pantalla. */
  toques: number;
  /** El lado corto de la pantalla, en píxeles de CSS. */
  ladoCorto: number;
}

const DENTRO_DE_OTRA_APP = /; wv\)|FBAN|FBAV|Instagram/;

/** Solo decide qué se explica: si se equivoca, el adulto puede elegir otro dispositivo. */
export function reconocer({ agente, toques, ladoCorto }: Pistas): Equipo {
  const esMac = /Macintosh/.test(agente);
  // El iPad dice que es un Mac, y una tablet Android que es Linux, pero esos no tienen pantalla táctil.
  if (/iPhone|iPod|iPad/.test(agente) || (esMac && toques > 1)) {
    const iphone = /iPhone|iPod/.test(agente);
    return {
      guia: iphone ? 'iphone' : 'ipad',
      esto: iphone ? 'este iPhone' : 'este iPad',
      dentroDeOtraApp: DENTRO_DE_OTRA_APP.test(agente) || !/Safari\//.test(agente),
    };
  }
  if (/Android/.test(agente) || (/Linux/.test(agente) && toques > 1)) {
    return {
      guia: /SamsungBrowser/.test(agente) ? 'samsung' : 'android',
      esto: ladoCorto < 500 ? 'este celular' : 'esta tablet',
      dentroDeOtraApp: DENTRO_DE_OTRA_APP.test(agente),
    };
  }
  return { guia: 'computadora', esto: 'esta computadora', dentroDeOtraApp: false };
}

export const esteEquipo = (): Equipo =>
  reconocer({ agente: navigator.userAgent, toques: navigator.maxTouchPoints, ladoCorto: Math.min(screen.width, screen.height) });

/** Si se ha abierto desde su icono, y no en una pestaña del navegador. */
export const estaInstalada = (): boolean =>
  (navigator as { standalone?: boolean }).standalone === true ||
  ['fullscreen', 'standalone', 'minimal-ui'].some((modo) => matchMedia(`(display-mode: ${modo})`).matches);

// ── El botón ──

/** No es un estándar, y TypeScript no lo conoce. */
interface AvisoDeInstalacion extends Event {
  prompt: () => Promise<unknown>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** Con el botón, ya instalada en esta visita, o siguiendo los pasos. */
export type Instalacion = 'boton' | 'hecha' | 'pasos';

let aviso: AvisoDeInstalacion | null = null;
let hecha = false;
const oyentes = new Set<() => void>();

const situacion = (): Instalacion => (hecha ? 'hecha' : aviso ? 'boton' : 'pasos');

function cambiar(nuevoAviso: AvisoDeInstalacion | null, yaHecha: boolean): void {
  aviso = nuevoAviso;
  hecha = yaHecha;
  oyentes.forEach((avisar) => avisar());
}

/** El navegador avisa una sola vez y muy pronto: hay que estar escuchando antes de pintar nada. */
export function escucharInstalacion(): void {
  window.addEventListener('beforeinstallprompt', (evento) => {
    evento.preventDefault(); // Sin la franja del navegador, que saldría delante del niño.
    cambiar(evento as AvisoDeInstalacion, false);
  });
  window.addEventListener('appinstalled', () => cambiar(null, true));
}

/** Cada aviso sirve para preguntar una vez. Si dice que no, quedan los pasos. */
export async function instalar(): Promise<void> {
  const pregunta = aviso;
  if (!pregunta) {
    return;
  }
  try {
    await pregunta.prompt();
    const { outcome } = await pregunta.userChoice;
    cambiar(null, hecha || outcome === 'accepted');
  } catch {
    cambiar(null, hecha);
  }
}

export const useInstalacion = (): Instalacion =>
  useSyncExternalStore((avisar) => {
    oyentes.add(avisar);
    return () => oyentes.delete(avisar);
  }, situacion);
