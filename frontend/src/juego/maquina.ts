import type { Problema } from '../api/contratos';

// «La máquina misteriosa»: qué hace la máquina, qué ejemplos se enseñan y cómo se explica. Lógica pura: maquina.test.ts.

/** Cuánto suma, o cuánto quita si es negativo. O el doble, que no suma siempre lo mismo. */
export type Regla = number | 'doble';

/** Un número que pasa por la máquina. */
export interface Fila {
  entra: number;
  sale: number;
}

export interface Montaje {
  regla: Regla;
  ejemplos: readonly Fila[];
  pregunta: Fila;
  /** Cuál de los dos números de la pregunta hay que averiguar. */
  falta: keyof Fila;
}

/** El motor manda la cuenta: «entra 4 y suma 2» es 4 + 2. Un número más él mismo es siempre «el doble». */
export function montarMaquina({ a, operador, b, resultado, incognita, nivel }: Problema): Montaje {
  const regla: Regla = operador === 'Resta' ? -b : a === b ? 'doble' : b;
  const falta = incognita === 'PrimerTermino' ? 'entra' : 'sale';
  return {
    regla,
    ejemplos: ejemplosDe(regla, a, falta, nivel).map((entra) => ({ entra, sale: loQueSale(regla, entra) })),
    pregunta: { entra: a, sale: resultado },
    falta,
  };
}

export const loQueSale = (regla: Regla, entra: number): number => (regla === 'doble' ? 2 * entra : entra + regla);

/** Los que pueden entrar sin salirse del nivel. En una máquina que suma 4 no entra un 4: parecería que hace el doble. */
const entradas = (regla: Regla, tope: number): number[] =>
  Array.from({ length: tope }, (_, i) => i + 1).filter((n) => n !== regla && loQueSale(regla, n) >= 1 && loQueSale(regla, n) <= tope);

/**
 * Siempre los mismos para el mismo ejercicio, y salteados: con 3, 4 y 5 seguidos bastaría con bajar por la columna de lo
 * que sale contando uno más, sin fijarse en lo que hace la máquina.
 */
function ejemplosDe(regla: Regla, entra: number, falta: keyof Fila, nivel: number): number[] {
  const libres = entradas(regla, nivel <= 3 ? 10 : 20).filter((n) => n !== entra);
  const listas = ordenados(libres, nivel === 1 ? 3 : 2);
  const buenas = [separados, elUltimoLejos]
    .map((lejos) => listas.filter((lista) => lejos([...lista, entra]) && noSigueLaCuenta([...lista, entra])))
    .find((l) => l.length > 0);
  const elegibles = buenas ?? listas;
  const mezcla = entra * 31 + (regla === 'doble' ? 7 : regla + 12) * 17 + (falta === 'sale' ? 0 : 5);
  return elegibles[mezcla % elegibles.length]!;
}

/** Todas las maneras de poner en orden `cuantos` números de los que hay. */
const ordenados = (numeros: readonly number[], cuantos: number): number[][] =>
  cuantos === 0 ? [[]] : numeros.flatMap((n) => ordenados(numeros.filter((otro) => otro !== n), cuantos - 1).map((resto) => [n, ...resto]));

const separados = (lista: readonly number[]): boolean => lista.every((n, i) => lista.every((m, j) => i === j || Math.abs(n - m) >= 2));

const elUltimoLejos = (lista: readonly number[]): boolean => Math.abs(lista.at(-1)! - lista.at(-2)!) >= 2;

const noSigueLaCuenta = (lista: readonly number[]): boolean => lista.at(-1)! - lista.at(-2)! !== lista.at(-2)! - lista.at(-3)!;

// ── Las palabras ──

/** Lo que se lee dentro de la máquina: «+2», «−3», «doble». */
export const enCorto = (regla: Regla): string => (regla === 'doble' ? 'doble' : conSigno(regla));

/** «Esta máquina…». */
export const queHace = (regla: Regla): string =>
  regla === 'doble' ? 'hace el doble' : regla > 0 ? `suma ${regla}` : `quita ${-regla}`;

export const preguntaDe = ({ falta }: Montaje): string => (falta === 'entra' ? '¿Qué entró?' : '¿Qué sale?');

const conSigno = (n: number): string => (n > 0 ? `+${n}` : `−${-n}`);

/** La cuenta, ya hecha. Para saber qué entró se deshace lo que hizo la máquina. */
export function explicarMaquina({ regla, pregunta: { entra, sale }, falta }: Montaje): string {
  if (regla === 'doble') {
    return `El doble de ${entra}: ${entra} y ${entra} son ${sale}`;
  }
  const cuanto = Math.abs(regla);
  return falta === 'entra'
    ? `Al revés: ${sale} ${regla > 0 ? '−' : '+'} ${cuanto} = ${entra}`
    : `${entra} ${regla > 0 ? '+' : '−'} ${cuanto} = ${sale}`;
}

/** Para lectores de pantalla. */
export function describirMaquina({ ejemplos, pregunta, falta }: Montaje): string {
  const vistos = ejemplos.map(({ entra, sale }) => `Entra ${entra}, sale ${sale}.`);
  return [...vistos, falta === 'entra' ? `¿Qué entró, si sale ${pregunta.sale}?` : `Entra ${pregunta.entra}, ¿qué sale?`].join(' ');
}

// ── El camino por la fila de números ──

/** Hasta aquí se va de uno en uno. */
const PASOS_SUELTOS = 3;

export interface Camino {
  /** Por dónde pasa: de uno en uno si son pocos; si no, de un salto, o de dos si hay que cruzar el 10. */
  paradas: number[];
  /** Las casillas que se dibujan, de la primera a la última. */
  casillas: number[];
  /** Lo que mide cada salto, o nulo si van de uno en uno. */
  saltos: (string | null)[];
}

/** De lo que se sabe a lo que falta. El doble no se recorre: se ve con dos filas de puntos. */
export function caminoDe({ regla, pregunta: { entra, sale }, falta }: Montaje): Camino | null {
  if (regla === 'doble') {
    return null;
  }
  const [desde, hasta] = falta === 'entra' ? [sale, entra] : [entra, sale];
  const cuantos = Math.abs(hasta - desde);
  const paso = Math.sign(hasta - desde);
  const sueltos = cuantos <= PASOS_SUELTOS;
  const cruzaEl10 = cuantos < 10 && (desde - 10) * (hasta - 10) < 0;

  const paradas = sueltos ? Array.from({ length: cuantos + 1 }, (_, i) => desde + paso * i) : cruzaEl10 ? [desde, 10, hasta] : [desde, hasta];
  const primera = Math.max(1, Math.min(desde, hasta) - 1);
  const ultima = Math.min(20, Math.max(desde, hasta) + 1);
  return {
    paradas,
    casillas: Array.from({ length: ultima - primera + 1 }, (_, i) => primera + i),
    saltos: paradas.slice(1).map((parada, i) => (sueltos ? null : conSigno(parada - paradas[i]!))),
  };
}
