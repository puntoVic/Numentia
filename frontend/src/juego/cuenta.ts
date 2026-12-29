import type { Problema, TipoReto } from '../api/contratos';
import { montar } from './balanza';
import { cartasDe, seVeConPuntos, textoDe } from './duelo';

const SIGNOS = { Suma: '+', Resta: '−' } as const;

/** La cuenta en una línea, para leerla fuera del juego: «8 + 5», «5 + ? = 13», «8 + 5 = 10 + ?», «8 + 5 u 11», «7 de 10». */
export function cuentaDe(problema: Problema, reto: TipoReto): string {
  const { a, operador, b, resultado, incognita, nivel } = problema;

  if (reto === 'PuntosRelampago') {
    if (nivel === 4) {
      return `${a} de 10`;
    }
    // Los números pequeños caben en un solo grupo.
    return b === 0 ? `${a} ${a === 1 ? 'punto' : 'puntos'}` : `${a} y ${b}`;
  }

  if (reto === 'Balanza') {
    const { platos, hueco } = montar(problema);
    return platos
      .map((numeros, plato) => numeros.map((n, i) => (plato === hueco.plato && i === hueco.posicion ? '?' : n)).join(' + '))
      .join(' = ');
  }

  if (incognita === 'Signo') {
    const [una, otra] = cartasDe(problema);
    return `${textoDe(una)} ${o(otra.a)} ${textoDe(otra)}${seVeConPuntos(problema) ? ' puntos' : ''}`;
  }

  const signo = SIGNOS[operador];
  switch (incognita) {
    case 'Resultado':
      return `${a} ${signo} ${b}`;
    case 'PrimerTermino':
      return `? ${signo} ${b} = ${resultado}`;
    case 'SegundoTermino':
      return `${a} ${signo} ? = ${resultado}`;
  }
}

/** Delante de ocho, once y ochenta se dice «u». */
const o = (n: number): string => (n === 8 || n === 11 || Math.floor(n / 10) === 8 ? 'u' : 'o');
