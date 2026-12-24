import type { ResultadoReciente, SolicitudMision, TipoReto } from '../api/contratos';
import { MAXIMO_SIN_CONTAR } from '../juego/juego';
import { guardarProgreso, leerDominio, leerProgreso } from './progresoLocal';
import { RETOS } from './retos';

// Lo que la misión de hoy lee y escribe del progreso guardado en la tablet.

/** Con menos habilidades practicadas no hay qué mezclar. */
export const HABILIDADES_PARA_MISION = 3;

const retosJugados = () => RETOS.map((reto) => ({ reto, ...leerProgreso(reto) })).filter((p) => p.nivel !== null);

export const hayMision = (): boolean => leerDominio().length >= HABILIDADES_PARA_MISION && retosJugados().length > 0;

export const solicitudDeMision = (): SolicitudMision => ({
  // Si un reto acumula muchas respuestas sin contar, las últimas son las que mejor dicen cómo va.
  retos: retosJugados().map(({ reto, recientes }) => ({ reto, recientes: recientes.slice(-MAXIMO_SIN_CONTAR) })),
  dominio: leerDominio(),
});

/**
 * La respuesta espera con las demás de su reto, y el motor la cuenta la próxima vez que juegue a él: es entonces
 * cuando puede cambiar el nivel. Así cada una cuenta una sola vez y la misión no necesita sus propias reglas.
 */
export function anotarRespuesta(reto: TipoReto, respuesta: ResultadoReciente): void {
  const progreso = leerProgreso(reto);
  guardarProgreso(reto, { ...progreso, recientes: [...progreso.recientes, respuesta] });
}
