import { describe, expect, it } from 'vitest';
import type { TipoReto } from '../api/contratos';
import { type Paso, pasoDe, queEntrena, tituloDe } from './pasos';
import { RETOS } from './retos';

/** Los espacios que no se parten se ven igual. */
const normal = (texto: string) => texto.replace(/\u00a0/g, ' ');
const truco = (reto: TipoReto, nivel: number) => normal(pasoDe(reto, nivel).truco);

describe('cada nivel, contado para un adulto', () => {
  const todos = RETOS.flatMap((reto) => [1, 2, 3, 4, 5].map((nivel): [TipoReto, number, Paso] => [reto, nivel, pasoDe(reto, nivel)]));

  it.each(todos)('%s, nivel %i: no falta nada', (_, __, paso) => {
    for (const texto of [paso.ejemplo, paso.nombre, paso.truco, paso.casa]) {
      expect(texto).not.toMatch(/undefined|NaN|^$/);
    }
    expect(paso.truco).toMatch(/\.$/);
    expect(paso.casa).toMatch(/[.»]$/);
  });

  it('«8 + 5» no se parte al final de una línea', () => {
    expect(pasoDe('SumasHasta20', 3).truco).toContain('8\u00a0+\u00a05');
  });
});

describe('desde 30, los textos se escriben con los números del ejemplo', () => {
  it('sumas', () => {
    expect(truco('SumasHasta100', 1)).toBe('Cambia solo una parte: en 62 + 5, el 60 se queda igual.');
    expect(truco('SumasHasta100', 2)).toBe('En dos saltos: en 67 + 5, primero 3 para llegar a 70 y luego 2 más.');
    expect(truco('SumasHasta100', 3)).toBe('Contar de diez en diez: 62, 72, 82.');
    expect(truco('SumasHasta100', 5)).toBe('Por partes, empezando por lo grande: 67 + 20 son 87, y 5 más, 92.');
    expect(truco('SumasHasta1000', 2)).toBe('En dos saltos: en 670 + 50, primero 30 para llegar a 700 y luego 20 más.');
    expect(truco('SumasHasta1000', 3)).toBe('Contar de cien en cien: 620, 720, 820.');
  });

  it('restas', () => {
    expect(truco('RestasHasta100', 1)).toBe('Cambia solo una parte: en 67 − 5, el 60 se queda igual.');
    expect(truco('RestasHasta100', 2)).toBe('En dos saltos: en 72 − 5, primero 2 para llegar a 70 y luego 3 más.');
    expect(truco('RestasHasta100', 3)).toBe('Contar de diez en diez: 82, 72, 62.');
    expect(truco('RestasHasta500', 5)).toBe('Por partes, empezando por lo grande: 425 − 100 son 325, y 58 menos, 267.');
    expect(truco('RestasHasta200', 4)).toBe('Por partes, empezando por lo grande: 159 − 30 son 129, y 5 menos, 124.');
  });

  it('todas las cuentas que se explican están bien', () => {
    for (const reto of RETOS) {
      for (const nivel of [1, 2, 3, 4, 5]) {
        const { ejemplo, truco: texto } = pasoDe(reto, nivel);
        const partes = normal(texto).match(/^Por partes.*: (\d+) ([+−]) (\d+) son (\d+), y (\d+) (?:más|menos), (\d+)\.$/);
        if (partes) {
          const [a, grande, medio, resto, total] = [1, 3, 4, 5, 6].map((i) => Number(partes[i])) as [number, number, number, number, number];
          const signo = partes[2] === '+' ? 1 : -1;
          expect(ejemplo).toBe(`${a} ${partes[2]} ${grande + resto}`);
          expect([a + signo * grande, medio + signo * resto]).toEqual([medio, total]);
        }
      }
    }
  });
});

it('los títulos dicen hasta qué número', () => {
  expect(tituloDe('SumasHasta50')).toBe('Sumas hasta 50');
  expect(tituloDe('Balanza')).toBe('La balanza');
  expect(tituloDe('Duelo')).toBe('Duelo de cantidades');
  expect(tituloDe('Maquina')).toBe('La máquina misteriosa');
  expect(queEntrena('RestasHasta20')).toBe('Quitar bajando de 10.');
  expect(queEntrena('SumasHasta200')).toBe('Sumar números grandes por partes.');
});
