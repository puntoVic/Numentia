import type { Incognita, Problema, TipoReto } from '../api/contratos';

// Marcos de 10: el apoyo que se ve antes de responder y la estrategia que se dibuja tras un fallo.
// Lógica pura (sin React): se prueba en ayudas.test.ts.

/** Contenido de cada hueco de un marco de 10. «falta» es un círculo sin rellenar: lo que hay que averiguar. */
export type Punto = 'vacio' | 'falta' | 'primero' | 'segundo' | 'queda' | 'quitado';

export const HUECOS_POR_MARCO = 10;

/** Dos marcos. Con números mayores no se dibujan puntos: se cuentan los pasos. */
const MAXIMO_DIBUJABLE = 2 * HUECOS_POR_MARCO;

export interface Ayuda {
  /**
   * Cero, uno o dos marcos de 10 huecos. Cada marco se rellena como en clase:
   * la fila de arriba de izquierda a derecha y después la de abajo.
   */
  marcos: Punto[][];
  /** La estrategia, p. ej. ["8 + 2 = 10", "10 + 3 = 13"]. */
  pasos: string[];
  /** Los puntos que forman la respuesta, para que el niño pueda contarlos. */
  resaltar: Exclude<Punto, 'vacio' | 'falta'> | null;
  /** Lo que dibujan los marcos, para lectores de pantalla. */
  descripcion: string;
}

export function calcularAyuda(problema: Problema, reto: TipoReto): Ayuda {
  const { a, b, resultado, incognita } = problema;
  return problema.operador === 'Suma'
    ? ayudaSuma(a, b, resultado, incognita, reto === 'Dobles')
    : ayudaResta(a, b, resultado, incognita);
}

/**
 * El mismo dibujo, pero antes de responder: el número que se pregunta sale como círculos sin rellenar.
 * En 8 + ? = 10 se ven 8 puntos y 2 círculos. Vacío si los números no caben en dos marcos.
 */
export function marcosDeApoyo(problema: Problema, reto: TipoReto): Punto[][] {
  const { marcos, resaltar } = calcularAyuda(problema, reto);
  return problema.incognita === 'Resultado' || resaltar === null
    ? marcos
    : marcos.map((marco) => marco.map((punto) => (punto === resaltar ? 'falta' : punto)));
}

/**
 * Sumas: los dos sumandos se ponen seguidos, así se ve cómo el segundo completa la decena
 * (8 + 5 → un marco lleno con 8 + 2 y 3 en el siguiente).
 * Dobles: un sumando en cada marco, para que se vea que son iguales o que uno tiene uno más.
 */
function ayudaSuma(a: number, b: number, resultado: number, incognita: Incognita, comoDobles: boolean): Ayuda {
  const ladoALado = comoDobles && a <= HUECOS_POR_MARCO && b <= HUECOS_POR_MARCO;

  const marcos =
    resultado > MAXIMO_DIBUJABLE
      ? []
      : ladoALado
        ? [...enMarcos(repetir('primero', a)), ...enMarcos(repetir('segundo', b))]
        : enMarcos([...repetir('primero', a), ...repetir('segundo', b)]);

  const pasos = comoDobles && Math.abs(a - b) <= 1 ? pasosDobles(a, b, resultado) : pasosSuma(a, b, resultado, incognita);

  return {
    marcos,
    pasos,
    resaltar: incognita === 'PrimerTermino' ? 'primero' : incognita === 'SegundoTermino' ? 'segundo' : null,
    descripcion: `${a} y ${b} son ${resultado}.`,
  };
}

/** Pasar por la decena: 8 + 5 = 8 + 2 + 3. Si falta el segundo sumando, se juntan los dos saltos (2 + 3 = 5). */
function pasosSuma(a: number, b: number, resultado: number, incognita: Incognita): string[] {
  if (resultado > MAXIMO_DIBUJABLE) {
    return pasosPorPartes(a, '+', b, incognita);
  }
  if (a < 10 && resultado > 10) {
    const hastaDiez = 10 - a;
    const resto = b - hastaDiez;
    const pasos = [`${a} + ${hastaDiez} = 10`, `10 + ${resto} = ${resultado}`];
    return incognita === 'SegundoTermino' ? [...pasos, `${hastaDiez} + ${resto} = ${b}`] : pasos;
  }
  return [`${a} + ${b} = ${resultado}`];
}

/** Casi dobles: 7 + 6 = 6 + 6 + 1. */
function pasosDobles(a: number, b: number, resultado: number): string[] {
  if (a === b) {
    return [`${a} + ${b} = ${resultado}`];
  }
  const menor = Math.min(a, b);
  return [`${menor} + ${menor} = ${2 * menor}`, `${2 * menor} + 1 = ${resultado}`];
}

/**
 * Restas: se dibuja el minuendo y se tachan los últimos puntos, empezando por el final.
 * En 14 − 6 primero se vacía el segundo marco (14 − 4 = 10) y luego se quitan 2 del primero.
 */
function ayudaResta(a: number, b: number, resultado: number, incognita: Incognita): Ayuda {
  const marcos = a > MAXIMO_DIBUJABLE ? [] : enMarcos([...repetir('queda', resultado), ...repetir('quitado', b)]);

  return {
    marcos,
    pasos: pasosResta(a, b, resultado, incognita),
    resaltar: incognita === 'Resultado' ? 'queda' : incognita === 'SegundoTermino' ? 'quitado' : null,
    descripcion: `De ${a} quitamos ${b} y quedan ${resultado}.`,
  };
}

function pasosResta(a: number, b: number, resultado: number, incognita: Incognita): string[] {
  // ? − 5 = 4: lo que quedó más lo que se quitó.
  if (incognita === 'PrimerTermino') {
    return [`${resultado} + ${b} = ${a}`];
  }
  if (a > MAXIMO_DIBUJABLE) {
    return pasosPorPartes(a, '−', b, incognita);
  }
  if (a > 10 && resultado < 10) {
    const hastaDiez = a - 10;
    const resto = b - hastaDiez;
    const pasos = [`${a} − ${hastaDiez} = 10`, `10 − ${resto} = ${resultado}`];
    return incognita === 'SegundoTermino' ? [...pasos, `${hastaDiez} + ${resto} = ${b}`] : pasos;
  }
  return [`${a} − ${b} = ${resultado}`];
}

/**
 * Con números grandes se avanza por partes, de mayor a menor: 67 + 25 → 67 + 20 = 87 → 87 + 5 = 92.
 * Si falta el segundo número, al final se juntan los saltos: 20 + 5 = 25.
 */
function pasosPorPartes(desde: number, signo: '+' | '−', cuanto: number, incognita: Incognita): string[] {
  const saltos = enSaltos(desde, signo, cuanto);
  let actual = desde;
  const pasos = saltos.map((salto) => {
    const antes = actual;
    actual = signo === '+' ? actual + salto : actual - salto;
    return `${antes} ${signo} ${salto} = ${actual}`;
  });
  return incognita === 'SegundoTermino' && saltos.length > 1 ? [...pasos, `${saltos.join(' + ')} = ${cuanto}`] : pasos;
}

/** 258 → 200, 50 y 8. Si solo hay una parte y se cruza una decena o centena, se para en ella: 67 + 5 → 3 y 2. */
function enSaltos(desde: number, signo: '+' | '−', cuanto: number): number[] {
  const cifras = [...String(cuanto)];
  const partes = cifras.map((c, i) => Number(c) * 10 ** (cifras.length - 1 - i)).filter((p) => p > 0);
  if (partes.length > 1) {
    return partes;
  }
  const redondo = 10 ** cifras.length;
  const sobra = desde % redondo;
  const hastaRedondo = signo === '−' || sobra === 0 ? sobra : redondo - sobra;
  return hastaRedondo > 0 && cuanto > hastaRedondo ? [hastaRedondo, cuanto - hastaRedondo] : partes;
}

const repetir = (punto: Punto, veces: number): Punto[] => Array.from({ length: veces }, () => punto);

/** Reparte los puntos en marcos de 10 y completa el último con huecos vacíos (siempre al menos un marco). */
function enMarcos(puntos: Punto[]): Punto[][] {
  const cantidad = Math.max(1, Math.ceil(puntos.length / HUECOS_POR_MARCO));
  const huecos = [...puntos, ...repetir('vacio', cantidad * HUECOS_POR_MARCO - puntos.length)];
  return Array.from({ length: cantidad }, (_, i) => huecos.slice(i * HUECOS_POR_MARCO, (i + 1) * HUECOS_POR_MARCO));
}
