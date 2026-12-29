import { describe, expect, it } from 'vitest';
import type { Incognita, Operador, Problema, TipoReto } from '../api/contratos';
import { cuentaDe } from './cuenta';

const problema = (a: number, operador: Operador, b: number, incognita: Incognita = 'Resultado', mas: Partial<Problema> = {}): Problema => {
  const resultado = operador === 'Suma' ? a + b : a - b;
  const respuestaCorrecta = { Resultado: resultado, PrimerTermino: a, SegundoTermino: b, Signo: 0 }[incognita];
  return { a, operador, b, resultado, incognita, nivel: 3, enunciado: '', respuestaCorrecta, ...mas };
};

describe('la cuenta en una línea', () => {
  it.each<[string, TipoReto, Problema]>([
    ['8 + 5', 'SumasHasta20', problema(8, 'Suma', 5)],
    ['13 − 4', 'RestasHasta20', problema(13, 'Resta', 4)],
    ['5 + ? = 13', 'SumasHasta20', problema(5, 'Suma', 8, 'SegundoTermino')],
    ['? − 5 = 4', 'RestasHasta10', problema(9, 'Resta', 5, 'PrimerTermino')],
    ['5 y 2', 'PuntosRelampago', problema(5, 'Suma', 2, 'Resultado', { nivel: 2 })],
    ['3 puntos', 'PuntosRelampago', problema(3, 'Suma', 0, 'Resultado', { nivel: 1 })],
    ['7 de 10', 'PuntosRelampago', problema(7, 'Suma', 3, 'SegundoTermino', { nivel: 4 })],
    ['7 = 5 + ?', 'Balanza', problema(5, 'Suma', 2, 'SegundoTermino', { nivel: 1 })],
    ['8 + 5 = 10 + ?', 'Balanza', problema(10, 'Suma', 3, 'SegundoTermino', { otroLado: { a: 8, operador: 'Suma', b: 5 } })],
    ['8 o 14 puntos', 'Duelo', problema(8, 'Suma', 0, 'Signo', { nivel: 1, otroLado: { a: 14, operador: 'Suma', b: 0 } })],
    ['8 + 5 u 11', 'Duelo', problema(8, 'Suma', 5, 'Signo', { nivel: 3, otroLado: { a: 11, operador: 'Suma', b: 0 } })],
    ['15 − 7 o 4 + 5', 'Duelo', problema(15, 'Resta', 7, 'Signo', { nivel: 5, otroLado: { a: 4, operador: 'Suma', b: 5 } })],
    ['? + 5 = 8 + 4', 'Balanza', problema(7, 'Suma', 5, 'PrimerTermino', { nivel: 5, otroLado: { a: 8, operador: 'Suma', b: 4 } })],
  ])('%s', (texto, reto, p) => expect(cuentaDe(p, reto)).toBe(texto));
});
