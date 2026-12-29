import type { ResultadoReciente, SolicitudMision, TipoReto } from '../api/contratos';
import { MAXIMO_SIN_CONTAR, PROBLEMAS_POR_PARTIDA } from '../juego/juego';
import { guardarProgreso, leerDominio, leerProgreso } from './progresoLocal';
import { type Juego, juegoDe, RETOS } from './retos';

// Lo que la misión de hoy lee y escribe del progreso guardado en la tablet.

/** Con uno solo no hay qué mezclar. */
export const RETOS_PARA_MISION = 2;

/** Cómo empiezan en el motor los nombres de las habilidades de cada juego. */
const HABILIDADES_DE: Record<Juego, string> = {
  AmigosDel10: 'complemento-',
  Dobles: 'dobles-',
  SumasHasta: 'suma-',
  RestasHasta: 'resta-',
  PuntosRelampago: 'puntos-',
  Balanza: 'balanza-',
  Duelo: 'duelo-',
  Maquina: 'maquina-',
};

/** Tienen su propia manera de jugarse, y en la misión nadie la explica: antes tiene que haber jugado una partida entera. */
const HAY_QUE_CONOCERLO: readonly TipoReto[] = ['PuntosRelampago', 'Balanza', 'Duelo', 'Maquina'];

/** Todo lo que ha respondido de un juego: lo que el motor ya contó y lo que espera en la tablet. */
const respuestasDe = (reto: TipoReto): number =>
  leerDominio()
    .filter((d) => d.habilidad.startsWith(HABILIDADES_DE[juegoDe(reto)]))
    .reduce((suma, d) => suma + d.respuestas, leerProgreso(reto).recientes.length);

const retosJugados = () =>
  RETOS.map((reto) => ({ reto, ...leerProgreso(reto) })).filter(
    ({ reto, nivel }) => nivel !== null && (!HAY_QUE_CONOCERLO.includes(reto) || respuestasDe(reto) >= PROBLEMAS_POR_PARTIDA),
  );

/**
 * Retos distintos a los que le falta jugar para tener misión, sea cual sea su nivel. Abrir un reto y salir sin
 * responder no cuenta: el motor no sabría nada de él.
 */
export function retosQueFaltan(): number {
  const respondidos = retosJugados().filter(({ reto }) => respuestasDe(reto) > 0);
  return Math.max(0, RETOS_PARA_MISION - respondidos.length);
}

/** Cuántas respuestas ha dado, contadas o no. Solo sirve para saber si ha jugado desde la última vez que se miró. */
export const respuestasDadas = (): number =>
  leerDominio().reduce((suma, d) => suma + d.respuestas, 0) + RETOS.reduce((suma, reto) => suma + leerProgreso(reto).recientes.length, 0);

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
