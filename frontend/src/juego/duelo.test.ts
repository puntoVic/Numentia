import { describe, expect, it } from 'vitest';
import type { Problema } from '../api/contratos';
import { type Carta, cartasDe, explicar, IGUALES, IZQUIERDA, DERECHA, nubes, puedenValerLoMismo, textoDe, type Tira, tiras, valor } from './duelo';

const carta = (texto: string): Carta => {
  const [a = 0, b = 0] = texto.split(/ [+−] /).map(Number);
  return { a, operador: texto.includes('−') ? 'Resta' : 'Suma', b };
};

/** «8 + 5 ? 11» → el problema que manda el motor. */
function problema(texto: string, nivel: number): Problema {
  const [una, otra] = texto.split(' ? ').map(carta) as [Carta, Carta];
  const [x, y] = [valor(una), valor(otra)];
  return {
    ...una,
    resultado: x,
    incognita: 'Signo',
    nivel,
    enunciado: texto,
    respuestaCorrecta: x === y ? IGUALES : x > y ? IZQUIERDA : DERECHA,
    otroLado: otra,
  };
}

const parejas = (desde: number, hasta: number): [Carta, Carta][] => {
  const numeros = Array.from({ length: hasta - desde + 1 }, (_, i) => carta(`${desde + i}`));
  return numeros.flatMap((x) => numeros.filter((y) => x !== y).map((y): [Carta, Carta] => [x, y]));
};

describe('las cartas', () => {
  it('un número solo se escribe sin el «+ 0»', () => {
    expect(cartasDe(problema('8 + 5 ? 11', 3)).map(textoDe)).toEqual(['8 + 5', '11']);
    expect(cartasDe(problema('15 − 7 ? 4 + 5', 5)).map(textoDe)).toEqual(['15 − 7', '4 + 5']);
  });

  it('«Valen lo mismo» solo sale donde puede ser verdad', () => {
    expect([1, 2, 3, 4, 5].map((nivel) => puedenValerLoMismo(problema('8 ? 14', nivel)))).toEqual([false, false, true, true, true]);
  });
});

describe('las nubes de puntos', () => {
  const todas = parejas(5, 20);

  it('no falta ninguno, no se tocan y no se salen del círculo', () => {
    for (const duelo of todas) {
      nubes(duelo).forEach(({ radio, puntos }, i) => {
        expect(puntos).toHaveLength(duelo[i]!.a);
        for (const [n, [x, y]] of puntos.entries()) {
          expect(Math.hypot(x - 50, y - 50) + radio).toBeLessThanOrEqual(50);
          expect(puntos.slice(n + 1).every(([px, py]) => Math.hypot(px - x, py - y) > 2 * radio)).toBe(true);
        }
      });
    }
  });

  it('los mismos números se dibujan siempre igual, y en cada lado de una manera', () => {
    expect(nubes([carta('8'), carta('14')])).toEqual(nubes([carta('8'), carta('14')]));
    const [una, otra] = nubes([carta('8'), carta('8')]);
    expect(una.puntos).not.toEqual(otra.puntos);
  });

  it('la mitad de las veces, los puntos son más grandes donde hay menos, con la misma tinta en las dos', () => {
    const conTruco = todas.filter((duelo) => {
      const [una, otra] = nubes(duelo);
      if (una.radio === otra.radio) {
        return false;
      }
      expect(una.radio > otra.radio).toBe(duelo[0].a < duelo[1].a);
      expect(una.radio ** 2 * duelo[0].a).toBeCloseTo(otra.radio ** 2 * duelo[1].a);
      return true;
    });
    expect(conTruco.length / todas.length).toBeCloseTo(0.5, 1);
  });
});

describe('qué se explica tras un fallo', () => {
  it.each([
    [1, '8 ? 14', '8 es menos que 14'],
    [2, '47 ? 62', '6 decenas son más que 4'],
    [2, '47 ? 43', 'Empatan en decenas: 7 es más que 3'],
    [3, '8 + 5 ? 11', '8 + 5 son 13, más que 11'],
    [3, '16 ? 8 + 5', '8 + 5 son 13, menos que 16'],
    [3, '8 + 5 ? 13', '8 + 5 son 13, ¡lo mismo!'],
    [4, '8 + 6 ? 7 + 8', 'El 8 empata: 7 es más que 6'],
    [4, '8 + 8 ? 6 + 8', 'El 8 empata: 8 es más que 6'],
    [4, '9 + 7 ? 6 + 8', '9 es más que 8, y 7 más que 6'],
    [4, '8 + 5 ? 4 + 9', 'Uno más y uno menos: valen lo mismo'],
    [4, '9 + 5 ? 7 + 7', 'Los dos son 14: valen lo mismo'],
    [4, '9 + 3 ? 8 + 6', '12 es menos que 14'],
    [5, '15 − 7 ? 4 + 5', '8 es menos que 9'],
    [5, '15 − 7 ? 12 − 4', 'Los dos son 8: valen lo mismo'],
  ])('nivel %i, %s: %s', (nivel, texto, frase) => expect(explicar(problema(texto, nivel))).toBe(frase));
});

describe('las tiras', () => {
  const LETRAS = { primero: 'A', segundo: 'B', quitado: 'x', vacia: '.' };
  const ver = ({ cuenta, casillas }: Tira) => `${cuenta}: ${casillas.map(({ tipo }) => LETRAS[tipo]).join('')}`;
  const sobran = ({ casillas }: Tira) => casillas.filter((c) => c.sobra).length;

  it('cada cuenta con sus dos números, y marcado lo que una tiene de más', () => {
    const [una, otra] = tiras(problema('8 + 5 ? 11', 3));
    expect([ver(una), ver(otra)]).toEqual(['8 + 5 = 13: AAAAAAAABBBBB.......', '11: AAAAAAAAAAA.........']);
    expect([sobran(una), sobran(otra)]).toEqual([2, 0]);
  });

  it('el número que está en las dos va delante: se ve que hasta ahí empatan', () => {
    expect(tiras(problema('8 + 6 ? 7 + 8', 4)).map((t) => t.cuenta)).toEqual(['8 + 6 = 14', '8 + 7 = 15']);
    expect(tiras(problema('8 + 5 ? 9 + 4', 4)).map((t) => t.cuenta)).toEqual(['8 + 5 = 13', '9 + 4 = 13']);
  });

  it('lo que se quita en una resta se ve, pero no cuenta', () => {
    const [resta, suma] = tiras(problema('15 − 7 ? 4 + 5', 5));
    expect(ver(resta)).toBe('15 − 7 = 8: AAAAAAAAxxxxxxx.....');
    expect([sobran(resta), sobran(suma)]).toEqual([0, 1]);
  });

  it('con dos cifras, cada casilla es una decena', () => {
    const [una] = tiras(problema('47 ? 62', 2));
    expect(una.casillas).toHaveLength(10);
    expect(una.casillas.map((c) => c.lleno).reduce((x, y) => x + y)).toBeCloseTo(4.7);
  });
});
