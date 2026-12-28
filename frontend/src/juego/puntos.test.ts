import { describe, expect, it } from 'vitest';
import type { TipoReto } from '../api/contratos';
import type { Punto } from './ayudas';
import type { Respuesta } from './juego';
import { ayudaDePuntos, type Dibujo, duracionDestello, marcosDeEjemplo, marcosDePuntos, opciones, type Vista } from './puntos';

const LETRAS: Record<Punto, string> = { vacio: '.', falta: 'o', primero: 'A', segundo: 'B', queda: '?', quitado: '?' };

/** Cada marco como un texto, con las filas separadas: «AAAAA BBB..». */
const ver = (dibujo: Dibujo, vista: Vista) =>
  marcosDePuntos(dibujo, vista).map((marco) => marco.map((p) => LETRAS[p]).join('').replace(/^(.{5})(?=.)/, '$1 '));

/** «1» y «0» son puntos acertados y fallados; «s» y «n», una suma acertada y otra fallada. */
const respuestas = (texto: string) =>
  [...texto].map((c) => {
    const reto: TipoReto = '10'.includes(c) ? 'PuntosRelampago' : 'SumasHasta20';
    return { correcta: '1s'.includes(c), problema: { reto } } as Respuesta;
  });

describe('cuánto dura el destello', () => {
  it.each([
    ['', 3000],
    ['1', 2000],
    ['11', 1500],
    ['1111111', 1500],
    ['110', 3000],
    ['1101', 2000],
    ['sss', 3000],
    ['s1ns', 2000],
    ['1n1s0s', 3000],
  ])('después de «%s»: %d ms', (texto, ms) => expect(duracionDestello(respuestas(texto))).toBe(ms));
});

describe('qué se enciende', () => {
  it.each<[string, Dibujo, string[], string[]]>([
    ['una fila', { a: 4, b: 0, nivel: 1 }, ['AAAA.'], ['AAAA.']],
    ['un marco', { a: 5, b: 3, nivel: 2 }, ['AAAAA AAA..'], ['AAAAA BBB..']],
    ['un grupo en cada fila', { a: 2, b: 4, nivel: 3 }, ['AA... AAAA.'], ['AA... BBBB.']],
    ['lo que falta para 10', { a: 7, b: 3, nivel: 4 }, ['AAAAA AA...'], ['AAAAA AAooo']],
    ['dos marcos', { a: 10, b: 4, nivel: 5 }, ['AAAAA AAAAA', 'AAAA. .....'], ['AAAAA AAAAA', 'BBBB. .....']],
  ])('%s', (_, dibujo, encendido, explicado) => {
    expect(ver(dibujo, 'encendido')).toEqual(encendido);
    expect(ver(dibujo, 'explicado')).toEqual(explicado);
    expect(ver(dibujo, 'apagado')).toEqual(encendido.map((marco) => marco.replace(/A/g, '.')));
  });

  it('la tarjeta del menú enseña un dibujo distinto en cada nivel', () => {
    expect(new Set([1, 2, 3, 4, 5].map((nivel) => JSON.stringify(marcosDeEjemplo(nivel)))).size).toBe(5);
  });
});

describe('qué se puede responder', () => {
  it.each([
    [1, 1, 5],
    [2, 1, 10],
    [3, 1, 10],
    [4, 1, 10],
    [5, 11, 20],
  ])('en el nivel %d, del %d al %d', (nivel, desde, hasta) => {
    const numeros = opciones({ a: 1, b: 1, nivel });
    expect([numeros[0], numeros[numeros.length - 1], numeros.length]).toEqual([desde, hasta, hasta - desde + 1]);
  });
});

it('tras un fallo dice cuánto suman los dos grupos', () => {
  expect(ayudaDePuntos({ a: 5, b: 3, nivel: 2 }).descripcion).toBe('5 y 3 son 8');
  expect(ayudaDePuntos({ a: 7, b: 3, nivel: 4 }).descripcion).toBe('7 y 3 son 10');
  expect(ayudaDePuntos({ a: 4, b: 0, nivel: 1 }).descripcion).toBe('Son 4');
});
