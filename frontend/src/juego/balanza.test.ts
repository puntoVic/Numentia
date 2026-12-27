import { describe, expect, it } from 'vitest';
import type { Incognita, Problema } from '../api/contratos';
import type { Punto } from './ayudas';
import { describir, explicar, faseDe, inclinacion, montar, numeroQueFalta, platoCompleto } from './balanza';

/** «8 + 5 = 10 + ?» → el problema que manda el motor. */
function problema(texto: string, respuesta: number, nivel = 3): Problema {
  const [izquierda = '', derecha = ''] = texto.split(' = ');
  const numeros = (lado: string) => lado.split(' + ').map((n) => (n === '?' ? respuesta : Number(n)));
  const [a = 0, b = 0] = numeros(derecha);
  const [x = 0, y] = numeros(izquierda);
  const incognita: Incognita = derecha.startsWith('?') ? 'PrimerTermino' : 'SegundoTermino';
  return {
    a,
    operador: 'Suma',
    b,
    resultado: a + b,
    incognita,
    nivel,
    enunciado: texto,
    respuestaCorrecta: respuesta,
    ...(y !== undefined && { otroLado: { a: x, operador: 'Suma', b: y } }),
  };
}

const LETRAS: Record<Punto, string> = { vacio: '.', falta: 'o', primero: 'A', segundo: 'B', queda: '?', quitado: '?' };
const ver = (marcos: Punto[][]) => marcos.map((marco) => marco.map((p) => LETRAS[p]).join(''));

describe('qué hay en cada plato', () => {
  it('un número a un lado y una suma al otro', () => {
    const b = montar(problema('7 = 5 + ?', 2, 1));
    expect(b).toEqual({ platos: [[7], [5, 2]], hueco: { plato: 1, posicion: 1 } });
    expect([platoCompleto(b), numeroQueFalta(b)]).toEqual([[7], 2]);
  });

  it('dos sumas, con el hueco en cualquiera de los dos números', () => {
    expect(montar(problema('8 + 5 = 10 + ?', 3))).toEqual({ platos: [[8, 5], [10, 3]], hueco: { plato: 1, posicion: 1 } });
    expect(montar(problema('9 + 6 = ? + 7', 8, 4))).toEqual({ platos: [[9, 6], [8, 7]], hueco: { plato: 1, posicion: 0 } });
  });

  it('en el último nivel el hueco también puede estar a la izquierda', () => {
    expect(montar(problema('9 + 4 = ? + 5', 8, 5)).hueco).toEqual({ plato: 1, posicion: 0 });
    expect(montar(problema('8 + 5 = 9 + ?', 4, 5))).toEqual({ platos: [[9, 4], [8, 5]], hueco: { plato: 0, posicion: 1 } });
  });
});

describe('hacia dónde se inclina', () => {
  const derecha = montar(problema('8 + 5 = 10 + ?', 3));
  const izquierda = montar(problema('8 + 5 = 9 + ?', 4, 5));

  it('antes de responder pesa más el plato completo', () => {
    expect(inclinacion(derecha, 0)).toBeLessThan(0);
    expect(inclinacion(izquierda, 0)).toBeGreaterThan(0);
  });

  it('con el número correcto pesan igual', () => {
    expect(inclinacion(derecha, 3)).toBe(0);
    expect(inclinacion(izquierda, 4)).toBe(0);
  });

  it('si se pasa, pesa más el suyo; y cuanto más se pasa, más se inclina, con un tope', () => {
    expect(inclinacion(izquierda, 6)).toBeLessThan(0);
    expect(inclinacion(derecha, 5)).toBeCloseTo(4.4);
    expect(inclinacion(derecha, 9)).toBeGreaterThan(inclinacion(derecha, 5));
    expect(inclinacion(derecha, 23)).toBe(10);
  });
});

describe('la explicación', () => {
  it.each<[string, number, string, string[], string[]]>([
    ['7 = 5 + ?', 2, '¡Casi! Mira: 5 y 2 son 7', ['5 + 2 = 7'], ['AAAAABB']],
    ['4 + 3 = 3 + ?', 4, '¡Casi! Son los mismos, cambiados de sitio', ['4 + 3 = 3 + 4'], ['AAAA', 'AAA']],
    ['8 + 5 = 10 + ?', 3, '¡Casi! Mira: pasa 2 del 5 al 8', ['8 + 2 = 10', '5 − 2 = 3'], ['AAAAAAAABB', 'AAAoo']],
    ['9 + 6 = ? + 7', 8, '¡Casi! Mira: pasa 1 del 9 al 6', ['6 + 1 = 7', '9 − 1 = 8'], ['AAAAAAAAo', 'AAAAAAB']],
    ['7 + 7 = 8 + ?', 6, '¡Casi! Mira: pasa 1 de un 7 al otro', ['7 + 1 = 8', '7 − 1 = 6'], ['AAAAAAAB', 'AAAAAAo']],
    ['5 + 4 = 2 + ?', 7, '¡Casi! Mira: pasa 2 del 4 al 5', ['5 + 2 = 7', '4 − 2 = 2'], ['AAAAABB', 'AAoo']],
  ])('%s', (texto, respuesta, mensaje, pasos, puntos) => {
    const e = explicar(montar(problema(texto, respuesta)));
    expect([e.mensaje, e.pasos, ver(e.puntos)]).toEqual([mensaje, pasos, puntos]);
  });

  it('siempre llega a los números del otro plato, y caben en un marco', () => {
    for (let x = 1; x <= 10; x++) {
      for (let y = 1; y <= 10; y++) {
        for (let visible = Math.max(1, x + y - 10); visible <= Math.min(10, x + y - 1); visible++) {
          const e = explicar(montar(problema(`${x} + ${y} = ${visible} + ?`, x + y - visible)));
          const quedan = e.puntos.map((marco) => marco.filter((p) => p !== 'falta').length).sort();
          expect(quedan, `${x} + ${y} = ${visible} + ?`).toEqual([visible, x + y - visible].sort());
          expect(Math.max(...e.puntos.map((marco) => marco.length))).toBeLessThanOrEqual(10);
        }
      }
    }
  });
});

it('solo hay un segundo intento, y solo si falla el primero', () => {
  expect(faseDe('ninguno', null, 3)).toBe('pregunta');
  expect(faseDe('acierto', null, 3)).toBe('acierto');
  expect(faseDe('fallo', null, 3)).toBe('otraVez');
  expect(faseDe('fallo', 3, 3)).toBe('acierto');
  expect(faseDe('fallo', 4, 3)).toBe('ayuda');
});

it('se puede leer sin verla', () => {
  const b = montar(problema('8 + 5 = 10 + ?', 3));
  expect(describir(b, inclinacion(b, 0))).toBe('En el plato izquierdo, 8 + 5. En el derecho, 10 + ?. Pesa más el izquierdo.');
  expect(describir(b, 0)).toMatch(/Pesan igual\.$/);
});
