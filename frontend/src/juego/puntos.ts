import type { Problema } from '../api/contratos';
import type { Ayuda, Punto } from './ayudas';
import type { Respuesta } from './juego';

// «Puntos relámpago»: qué se enciende, cuánto dura y qué se puede responder. Lógica pura (sin React): puntos.test.ts.
// El motor manda cada dibujo como una suma: 5 + 3 son un grupo de cinco puntos y otro de tres.

export type Dibujo = Pick<Problema, 'a' | 'b' | 'nivel'>;

/** «explicado» distingue los dos grupos, o señala los huecos que faltan para 10. */
export type Vista = 'apagado' | 'encendido' | 'explicado';

/** El marco se ve vacío antes de encenderse, para que le dé tiempo a mirar. */
export const PREPARAR_MS = 800;

/** Con ningún acierto seguido, con uno y con dos o más. Un fallo devuelve el tiempo del principio. */
const DURACIONES_MS = [3000, 2000, 1500] as const;

const FILA = 5;
const MARCO = 2 * FILA;
const NIVEL_DOS_GRUPOS = 3;
const NIVEL_FALTAN = 4;

/** Solo cuentan los puntos: en la misión, acertar tres sumas no acorta el destello. */
export function duracionDestello(respuestas: readonly Respuesta[]): number {
  let seguidos = 0;
  for (const { correcta, problema } of respuestas) {
    if (problema.reto === 'PuntosRelampago') {
      seguidos = correcta ? seguidos + 1 : 0;
    }
  }
  return DURACIONES_MS[Math.min(seguidos, DURACIONES_MS.length - 1)]!;
}

export const preguntaFaltan = ({ nivel }: Dibujo): boolean => nivel === NIVEL_FALTAN;

/** Los números de la tira. Solo los que pueden salir: con menos donde buscar, responde antes. */
export function opciones({ nivel }: Dibujo): number[] {
  const [desde, cuantas] = nivel === 1 ? [1, FILA] : nivel === 5 ? [MARCO + 1, MARCO] : [1, MARCO];
  return Array.from({ length: cuantas }, (_, i) => desde + i);
}

export function marcosDePuntos(dibujo: Dibujo, vista: Vista): Punto[][] {
  const { a, b, nivel } = dibujo;
  const huecos = Array.from({ length: nivel === 1 ? FILA : nivel === 5 ? 2 * MARCO : MARCO }, (): Punto => 'vacio');

  if (vista !== 'apagado') {
    huecos.fill('primero', 0, a);
    // Los grupos van seguidos, menos cuando cada uno ocupa su fila.
    const inicio = nivel === NIVEL_DOS_GRUPOS ? FILA : a;
    if (!preguntaFaltan(dibujo)) {
      huecos.fill(vista === 'explicado' ? 'segundo' : 'primero', inicio, inicio + b);
    } else if (vista === 'explicado') {
      huecos.fill('falta', inicio, inicio + b);
    }
  }

  return nivel === 5 ? [huecos.slice(0, MARCO), huecos.slice(MARCO)] : [huecos];
}

/** Tras un fallo: los dos grupos y cuánto suman. La cuenta la dice el mensaje, así que no hay pasos. */
export const ayudaDePuntos = (dibujo: Dibujo): Ayuda => ({
  marcos: marcosDePuntos(dibujo, 'explicado'),
  pasos: [],
  resaltar: null,
  descripcion: dibujo.b === 0 ? `Son ${dibujo.a}` : `${dibujo.a} y ${dibujo.b} son ${dibujo.a + dibujo.b}`,
});

const EJEMPLOS = [[4, 0], [5, 3], [4, 3], [7, 3], [10, 4]] as const;

/** Para la tarjeta del menú: un dibujo como los que salen en su nivel. */
export function marcosDeEjemplo(nivel: number): Punto[][] {
  const [a, b] = EJEMPLOS[Math.min(Math.max(nivel, 1), EJEMPLOS.length) - 1]!;
  return marcosDePuntos({ a, b, nivel }, nivel === NIVEL_FALTAN ? 'explicado' : 'encendido');
}
