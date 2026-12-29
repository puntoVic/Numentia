import { describe, expect, it } from 'vitest';
import type { Problema } from '../api/contratos';
import { caminoDe, describirMaquina, enCorto, explicarMaquina, type Fila, loQueSale, montarMaquina, preguntaDe, queHace, type Regla } from './maquina';

/** «4 + 2» o «? + 3 = 8» → el problema que manda el motor. */
function problema(entra: number, regla: Regla, falta: keyof Fila = 'sale', nivel = 1): Problema {
  const [b, sale] = [regla === 'doble' ? entra : Math.abs(regla), loQueSale(regla, entra)];
  return {
    a: entra,
    operador: sale > entra ? 'Suma' : 'Resta',
    b,
    resultado: sale,
    incognita: falta === 'entra' ? 'PrimerTermino' : 'Resultado',
    nivel,
    enunciado: '',
    respuestaCorrecta: falta === 'entra' ? entra : sale,
  };
}

const montar = (...datos: Parameters<typeof problema>) => montarMaquina(problema(...datos));

/** Los mismos que puede mandar MaquinaGenerador.cs en cada nivel. */
const CAMBIOS: Record<number, [cambios: number[], falta: keyof Fila, tope: number][]> = {
  1: [[[1, 2], 'sale', 10]],
  2: [[[3, 4, 5], 'sale', 10]],
  3: [[[1, 2, 3], 'entra', 10]],
  4: [[[2, 3, 4, 5, 10], 'sale', 20]],
  5: [[[2, 3, 4, 5, 10], 'entra', 20], [[6, 7, 8, 9], 'sale', 20]],
};

const todos = (nivel: number): Problema[] => [
  ...CAMBIOS[nivel]!.flatMap(([cambios, falta, tope]) =>
    cambios.flatMap((n) => [n, -n]).flatMap((regla) =>
      Array.from({ length: tope }, (_, i) => i + 1)
        .filter((entra) => entra !== regla && entra + regla >= 1 && entra + regla <= tope)
        .filter((entra) => tope === 10 || Math.max(entra, entra + regla) > 10)
        .map((entra) => problema(entra, regla, falta, nivel)),
    ),
  ),
  ...(nivel === 5 ? Array.from({ length: 10 }, (_, i) => problema(i + 1, 'doble', 'sale', 5)) : []),
];

describe.each([
  [1, 32, 3, 10],
  [2, 33, 2, 10],
  [3, 45, 2, 10],
  [4, 99, 2, 20],
  [5, 185, 2, 20],
])('los ejemplos del nivel %i', (nivel, cuantos, ejemplos, tope) => {
  const problemas = todos(nivel);
  const montados = problemas.map(montarMaquina);

  it('son tres al principio y después dos, sin repetir números ni salirse del nivel', () => {
    expect(montados).toHaveLength(cuantos);
    for (const { ejemplos: filas, pregunta } of montados) {
      const entran = [...filas, pregunta].map((f) => f.entra);
      expect(filas).toHaveLength(ejemplos);
      expect(new Set(entran).size).toBe(ejemplos + 1);
      expect([...filas, pregunta].flatMap((f) => [f.entra, f.sale]).every((n) => n >= 1 && n <= tope)).toBe(true);
    }
  });

  it('dejan una sola regla posible', () => {
    const reglas: Regla[] = ['doble', ...Array.from({ length: 39 }, (_, i) => i - 19)];
    for (const { ejemplos: filas, regla } of montados) {
      expect(reglas.filter((r) => filas.every((f) => loQueSale(r, f.entra) === f.sale))).toEqual([regla]);
    }
  });

  it('no dejan acertar bajando por la columna', () => {
    for (const { ejemplos: filas, pregunta, falta } of montados) {
      const [ultimo, anterior] = [filas.at(-1)![falta], filas.at(-2)![falta]];
      expect(pregunta[falta]).not.toBe(ultimo + 1);
      expect(pregunta[falta]).not.toBe(ultimo + (ultimo - anterior));
    }
  });

  it('son siempre los mismos: no cambian al volver a pintarse', () => {
    expect(problemas.map(montarMaquina)).toEqual(montados);
  });
});

describe('las palabras', () => {
  it.each([
    [montar(4, 2), '+2', 'suma 2', '¿Qué sale?', '4 + 2 = 6'],
    [montar(9, -4, 'sale', 2), '−4', 'quita 4', '¿Qué sale?', '9 − 4 = 5'],
    [montar(5, 3, 'entra', 3), '+3', 'suma 3', '¿Qué entró?', 'Al revés: 8 − 3 = 5'],
    [montar(5, -3, 'entra', 3), '−3', 'quita 3', '¿Qué entró?', 'Al revés: 2 + 3 = 5'],
    [montar(7, 'doble', 'sale', 5), 'doble', 'hace el doble', '¿Qué sale?', 'El doble de 7: 7 y 7 son 14'],
  ])('%#', (m, corto, hace, pregunta, explicacion) => {
    expect([enCorto(m.regla), queHace(m.regla), preguntaDe(m), explicarMaquina(m)]).toEqual([corto, hace, pregunta, explicacion]);
  });

  it('se puede jugar sin verla', () => {
    expect(describirMaquina(montar(4, 2))).toMatch(/^(Entra \d+, sale \d+\. ){3}Entra 4, ¿qué sale\?$/);
    expect(describirMaquina(montar(5, 3, 'entra', 3))).toMatch(/^(Entra \d+, sale \d+\. ){2}¿Qué entró, si sale 8\?$/);
  });
});

describe('el camino', () => {
  it('va de uno en uno si son pocos', () => {
    expect(caminoDe(montar(4, 2))).toEqual({ paradas: [4, 5, 6], casillas: [3, 4, 5, 6, 7], saltos: [null, null] });
  });

  it('de lo que sale a lo que entró, si es lo que se pregunta', () => {
    expect(caminoDe(montar(5, 3, 'entra', 3))?.paradas).toEqual([8, 7, 6, 5]);
  });

  it('de un salto si son muchos, y de dos si cruza el 10', () => {
    expect(caminoDe(montar(9, -4, 'sale', 2))).toMatchObject({ paradas: [9, 5], saltos: ['−4'] });
    expect(caminoDe(montar(8, 5, 'sale', 4))).toMatchObject({ paradas: [8, 10, 13], saltos: ['+2', '+3'] });
    expect(caminoDe(montar(7, 10, 'sale', 4))).toMatchObject({ paradas: [7, 17], saltos: ['+10'] });
  });

  it('no se sale de la fila de números, y el doble no lo usa', () => {
    expect(caminoDe(montar(18, 2, 'sale', 4))?.casillas).toEqual([17, 18, 19, 20]);
    expect(caminoDe(montar(3, -2))?.casillas).toEqual([1, 2, 3, 4]);
    expect(caminoDe(montar(7, 'doble', 'sale', 5))).toBeNull();
  });
});
