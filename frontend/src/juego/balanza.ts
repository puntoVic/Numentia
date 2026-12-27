import type { Problema } from '../api/contratos';
import type { Punto } from './ayudas';
import type { Feedback } from './juego';

// «La balanza»: qué hay en cada plato, cuánto se inclina y cómo se explica. Lógica pura (sin React): balanza.test.ts.

type Plato = 0 | 1;

export interface Balanza {
  /** Los números de cada plato, izquierda y derecha: uno o dos, del 1 al 10. */
  platos: readonly [readonly number[], readonly number[]];
  /** Dónde está el número que falta. */
  hueco: { plato: Plato; posicion: Plato };
}

export interface Explicacion {
  mensaje: string;
  pasos: string[];
  /** El plato completo, número a número: en «segundo», los puntos que llegan; en «falta», los que se van. */
  puntos: Punto[][];
}

/** «otraVez» es el segundo intento: la respuesta ya está contada, y es solo para aprender. */
export type Fase = 'pregunta' | 'otraVez' | 'acierto' | 'ayuda';

/** `feedback` es el de la primera respuesta, y `segunda`, lo que puso después si falló. */
export function faseDe(feedback: Feedback, segunda: number | null, correcta: number): Fase {
  if (feedback === 'ninguno') {
    return 'pregunta';
  }
  if (feedback === 'acierto' || segunda === correcta) {
    return 'acierto';
  }
  return segunda === null ? 'otraVez' : 'ayuda';
}

const NIVEL_MEZCLA = 5;

/** El hueco está a la derecha, menos en el último nivel: ahí puede estar en cualquiera de los dos platos. */
export function montar({ a, b, resultado, incognita, nivel, otroLado }: Problema): Balanza {
  const completo = otroLado ? [otroLado.a, otroLado.b] : [resultado];
  // Depende solo del problema: así no cambia de plato al volver a pintarse.
  const plato = nivel === NIVEL_MEZCLA && completo[0]! % 2 === 0 ? 0 : 1;
  return {
    platos: plato === 0 ? [[a, b], completo] : [completo, [a, b]],
    hueco: { plato, posicion: incognita === 'PrimerTermino' ? 0 : 1 },
  };
}

export const platoCompleto = ({ platos, hueco }: Balanza): readonly number[] => platos[hueco.plato === 0 ? 1 : 0];

export const numeroQueFalta = ({ platos, hueco }: Balanza): number => platos[hueco.plato][hueco.posicion]!;

const GRADOS_MINIMOS = 3;
const GRADOS_POR_UNIDAD = 0.7;
const GRADOS_MAXIMOS = 10;

/**
 * Hacia el plato que pesa más (negativo, el izquierdo), y más cuanto mayor es la diferencia. Con 0, pesan igual.
 * `puesto` es lo que ha puesto el niño en el hueco: 0 si todavía nada.
 */
export function inclinacion(balanza: Balanza, puesto: number): number {
  const deMas = puesto - numeroQueFalta(balanza);
  if (deMas === 0) {
    return 0;
  }
  const grados = Math.min(GRADOS_MAXIMOS, GRADOS_MINIMOS + Math.abs(deMas) * GRADOS_POR_UNIDAD);
  return deMas > 0 === (balanza.hueco.plato === 1) ? grados : -grados;
}

/** Siempre la misma idea: lo que gana un número lo pierde el otro. */
export function explicar(balanza: Balanza): Explicacion {
  const completo = platoCompleto(balanza);
  const falta = numeroQueFalta(balanza);
  const visible = balanza.platos[balanza.hueco.plato][balanza.hueco.posicion === 0 ? 1 : 0]!;
  const [x, y] = completo;

  if (x === undefined || y === undefined) {
    return {
      mensaje: `¡Casi! Mira: ${visible} y ${falta} son ${visible + falta}`,
      pasos: [`${visible} + ${falta} = ${visible + falta}`],
      puntos: [[...puntos('primero', visible), ...puntos('segundo', falta)]],
    };
  }

  if (visible === x || visible === y) {
    return {
      mensaje: '¡Casi! Son los mismos, cambiados de sitio',
      pasos: [`${x} + ${y} = ${visible} + ${falta}`],
      puntos: completo.map((n) => puntos('primero', n)),
    };
  }

  // El número visible sale del que más se le parece: en 8 + 5 = 10 + ?, el 8 gana 2 y el 5 los pierde.
  const cercano = Math.abs(visible - x) <= Math.abs(visible - y) ? 0 : 1;
  const cambio = visible - completo[cercano]!;
  const gana = cambio > 0 ? cercano : 1 - cercano;
  const cuantos = Math.abs(cambio);
  const [sube, baja] = [completo[gana]!, completo[1 - gana]!];

  return {
    mensaje: `¡Casi! Mira: pasa ${cuantos} ${sube === baja ? `de un ${baja} al otro` : `del ${baja} al ${sube}`}`,
    pasos: [`${sube} + ${cuantos} = ${sube + cuantos}`, `${baja} − ${cuantos} = ${baja - cuantos}`],
    puntos: completo.map((n, i) =>
      i === gana
        ? [...puntos('primero', n), ...puntos('segundo', cuantos)]
        : [...puntos('primero', n - cuantos), ...puntos('falta', cuantos)],
    ),
  };
}

export const puntos = (punto: Punto, cuantos: number): Punto[] => Array.from({ length: cuantos }, () => punto);

/** Para lectores de pantalla. */
export function describir({ platos, hueco }: Balanza, grados: number): string {
  const [izquierda, derecha] = platos.map((numeros, plato) =>
    numeros.map((n, i) => (plato === hueco.plato && i === hueco.posicion ? '?' : n)).join(' + '),
  );
  const peso = grados === 0 ? 'Pesan igual' : `Pesa más el ${grados < 0 ? 'izquierdo' : 'derecho'}`;
  return `En el plato izquierdo, ${izquierda}. En el derecho, ${derecha}. ${peso}.`;
}
