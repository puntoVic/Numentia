import type { Problema, TipoReto } from '../api/contratos';
import { montar } from './balanza';

const SIGNOS = { Suma: '+', Resta: '−' } as const;

/** La cuenta en una línea, para leerla fuera del juego: «8 + 5», «5 + ? = 13», «8 + 5 = 10 + ?», «7 de 10». */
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
