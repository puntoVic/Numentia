import type { ResultadoReciente, SolicitudMision, TipoReto } from '../api/contratos';
import { MAXIMO_SIN_CONTAR } from '../juego/juego';
import { guardarProgreso, leerDominio, leerProgreso } from './progresoLocal';
import { type Juego, juegoDe, RETOS } from './retos';

// Lo que la misión de hoy lee y escribe del progreso guardado en la tablet.

/** Con uno solo no hay qué mezclar. */
export const RETOS_PARA_MISION = 2;

/**
 * En «Puntos relámpago» hay que estar mirando: entre dos cuentas, el destello lo pillaría desprevenido.
 * «La balanza» se juega en su propia pantalla, y la misión solo sabe escribir cuentas.
 */
const RETOS_DE_MISION = RETOS.filter((reto) => reto !== 'PuntosRelampago' && reto !== 'Balanza');

const retosJugados = () => RETOS_DE_MISION.map((reto) => ({ reto, ...leerProgreso(reto) })).filter((p) => p.nivel !== null);

/** Cómo empiezan en el motor los nombres de las habilidades de cada juego. */
const HABILIDADES_DE: Record<Juego, string> = {
  AmigosDel10: 'complemento-',
  Dobles: 'dobles-',
  SumasHasta: 'suma-',
  RestasHasta: 'resta-',
  PuntosRelampago: 'puntos-',
  Balanza: 'balanza-',
};

/**
 * Retos distintos a los que le falta jugar para tener misión, sea cual sea su nivel. Abrir un reto y salir sin
 * responder no cuenta: el motor no sabría nada de él.
 */
export function retosQueFaltan(): number {
  const dominio = leerDominio();
  const respondidos = retosJugados().filter(
    ({ reto, recientes }) => recientes.length > 0 || dominio.some((d) => d.habilidad.startsWith(HABILIDADES_DE[juegoDe(reto)])),
  );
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
