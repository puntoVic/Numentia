import type { Mision } from '../api/contratos';
import { type AccionPartida, type EstadoPartida, reducirPartida } from './juego';

// Lógica pura de la «Misión de hoy»: una partida cuyos ejercicios llegan todos juntos y son de retos distintos.

export type AccionMision = AccionPartida | { tipo: 'misionRecibida'; mision: Mision };

export function reducirMision(estado: EstadoPartida, accion: AccionMision): EstadoPartida {
  return accion.tipo === 'misionRecibida'
    ? { ...estado, pidiendoLote: false, cola: accion.mision.ejercicios.map(({ reto, apoyo, problema }) => ({ ...problema, reto, apoyo })) }
    : reducirPartida(estado, accion);
}

/** Solo al empezar, o al reintentar si no llegó: después no hace falta la red. */
export const hayQuePedirMision = (estado: EstadoPartida): boolean =>
  estado.cola.length === 0 && estado.respuestas.length === 0 && !estado.pidiendoLote && !estado.errorConexion;
