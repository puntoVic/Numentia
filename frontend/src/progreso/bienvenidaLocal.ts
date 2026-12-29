import { estaInstalada } from '../pwa/instalacion';
import { nadaGuardado } from './copiaLocal';

// La bienvenida es para el adulto que abre la app por primera vez. No va en la copia de seguridad: es de este dispositivo.

const CLAVE = 'numentia:bienvenida';

/** Quien ya juega no la ve. Tampoco sale en la app instalada: para instalarla hubo que pasar antes por ella. */
export function hayQueDarLaBienvenida(): boolean {
  try {
    return localStorage.getItem(CLAVE) === null && nadaGuardado() && !estaInstalada();
  } catch {
    return false; // Almacenamiento bloqueado: saldría cada vez.
  }
}

export function apuntarBienvenida(): void {
  try {
    localStorage.setItem(CLAVE, 'vista');
  } catch {
    // Almacenamiento lleno: como mucho, saldrá otra vez.
  }
}
