import { describe, expect, it } from 'vitest';
import type { Incognita, Problema, TipoReto } from '../api/contratos';
import { type Ayuda, calcularAyuda, HUECOS_POR_MARCO, marcosDeApoyo, type Punto } from './ayudas';

const respuesta = (a: number, b: number, resultado: number, incognita: Incognita) =>
  incognita === 'PrimerTermino' ? a : incognita === 'SegundoTermino' ? b : resultado;

const suma = (a: number, b: number, incognita: Incognita = 'Resultado'): Problema => ({
  a,
  operador: 'Suma',
  b,
  resultado: a + b,
  incognita,
  nivel: 1,
  enunciado: '',
  respuestaCorrecta: respuesta(a, b, a + b, incognita),
});

const resta = (a: number, b: number, incognita: Incognita = 'Resultado'): Problema => ({
  a,
  operador: 'Resta',
  b,
  resultado: a - b,
  incognita,
  nivel: 1,
  enunciado: '',
  respuestaCorrecta: respuesta(a, b, a - b, incognita),
});

/** marco(['primero', 8], ['segundo', 2]) → 10 huecos, completando con vacíos. */
const marco = (...tramos: [Punto, number][]): Punto[] => {
  const puntos = tramos.flatMap(([punto, veces]) => Array.from({ length: veces }, () => punto));
  return [...puntos, ...Array.from({ length: HUECOS_POR_MARCO - puntos.length }, (): Punto => 'vacio')];
};

const contar = (ayuda: Ayuda, punto: Punto) => ayuda.marcos.flat().filter((p) => p === punto).length;

/** "8 + 2 = 10" → ¿es cierto? */
const esCierto = (paso: string) => {
  const partes = /^(\d+) ([+−]) (\d+) = (\d+)$/.exec(paso);
  if (!partes) {
    return false;
  }
  const [, x, signo, y, z] = partes;
  return (signo === '+' ? Number(x) + Number(y) : Number(x) - Number(y)) === Number(z);
};

describe('ayuda en sumas', () => {
  it('completa la decena al pasarla: 8 + 5 = 8 + 2 + 3', () => {
    const ayuda = calcularAyuda(suma(8, 5), 'SumasHasta20');

    expect(ayuda.marcos).toEqual([marco(['primero', 8], ['segundo', 2]), marco(['segundo', 3])]);
    expect(ayuda.pasos).toEqual(['8 + 2 = 10', '10 + 3 = 13']);
    expect(ayuda.resaltar).toBeNull();
  });

  it('si falta el segundo sumando, junta los dos saltos y resalta sus puntos', () => {
    const ayuda = calcularAyuda(suma(5, 8, 'SegundoTermino'), 'SumasHasta20');

    expect(ayuda.pasos).toEqual(['5 + 5 = 10', '10 + 3 = 13', '5 + 3 = 8']);
    expect(ayuda.resaltar).toBe('segundo');
  });

  it('los amigos del 10 llenan un solo marco', () => {
    const ayuda = calcularAyuda(suma(7, 3, 'SegundoTermino'), 'AmigosDel10');

    expect(ayuda.marcos).toEqual([marco(['primero', 7], ['segundo', 3])]);
    expect(ayuda.pasos).toEqual(['7 + 3 = 10']);
  });

  it('la decena más unidades no necesita pasos intermedios', () => {
    const ayuda = calcularAyuda(suma(10, 4), 'SumasHasta20');

    expect(ayuda.marcos).toEqual([marco(['primero', 10]), marco(['segundo', 4])]);
    expect(ayuda.pasos).toEqual(['10 + 4 = 14']);
  });

  it('si falta el primer sumando, resalta sus puntos', () => {
    const ayuda = calcularAyuda(suma(4, 3, 'PrimerTermino'), 'SumasHasta10');

    expect(ayuda.marcos).toEqual([marco(['primero', 4], ['segundo', 3])]);
    expect(ayuda.resaltar).toBe('primero');
  });
});

describe('ayuda en dobles', () => {
  it('pone cada sumando en su marco para que se vea que son iguales', () => {
    const ayuda = calcularAyuda(suma(6, 6), 'Dobles');

    expect(ayuda.marcos).toEqual([marco(['primero', 6]), marco(['segundo', 6])]);
    expect(ayuda.pasos).toEqual(['6 + 6 = 12']);
  });

  it('los casi dobles se apoyan en el doble del menor: 7 + 6 = 6 + 6 + 1', () => {
    const ayuda = calcularAyuda(suma(7, 6), 'Dobles');

    expect(ayuda.marcos).toEqual([marco(['primero', 7]), marco(['segundo', 6])]);
    expect(ayuda.pasos).toEqual(['6 + 6 = 12', '12 + 1 = 13']);
  });
});

describe('ayuda en restas', () => {
  it('tacha desde el final: 14 − 6 = 14 − 4 − 2', () => {
    const ayuda = calcularAyuda(resta(14, 6), 'RestasHasta20');

    expect(ayuda.marcos).toEqual([marco(['queda', 8], ['quitado', 2]), marco(['quitado', 4])]);
    expect(ayuda.pasos).toEqual(['14 − 4 = 10', '10 − 2 = 8']);
    expect(ayuda.resaltar).toBe('queda');
  });

  it('si falta lo que se quita, junta los dos saltos y resalta lo tachado', () => {
    const ayuda = calcularAyuda(resta(13, 6, 'SegundoTermino'), 'RestasHasta20');

    expect(ayuda.pasos).toEqual(['13 − 3 = 10', '10 − 3 = 7', '3 + 3 = 6']);
    expect(ayuda.resaltar).toBe('quitado');
  });

  it('si falta el número de partida, suma lo que queda y lo que se quitó', () => {
    const ayuda = calcularAyuda(resta(9, 5, 'PrimerTermino'), 'RestasHasta10');

    expect(ayuda.marcos).toEqual([marco(['queda', 4], ['quitado', 5])]);
    expect(ayuda.pasos).toEqual(['4 + 5 = 9']);
    expect(ayuda.resaltar).toBeNull();
  });

  it('sin cruzar la decena basta un paso', () => {
    expect(calcularAyuda(resta(14, 4), 'RestasHasta20').pasos).toEqual(['14 − 4 = 10']);
    expect(calcularAyuda(resta(10, 3), 'AmigosDel10').pasos).toEqual(['10 − 3 = 7']);
  });
});

describe('invariantes para todos los problemas hasta 20', () => {
  const incognitas: Incognita[] = ['Resultado', 'PrimerTermino', 'SegundoTermino'];
  const retosDeSuma: TipoReto[] = ['SumasHasta20', 'Dobles'];

  it('en las sumas dibuja exactamente los dos sumandos y todos los pasos son ciertos', () => {
    for (const reto of retosDeSuma) {
      for (let a = 0; a <= 10; a++) {
        for (let b = 0; b <= 10; b++) {
          for (const incognita of incognitas) {
            const ayuda = calcularAyuda(suma(a, b, incognita), reto);

            expect(contar(ayuda, 'primero')).toBe(a);
            expect(contar(ayuda, 'segundo')).toBe(b);
            expect(ayuda.marcos.every((m) => m.length === HUECOS_POR_MARCO)).toBe(true);
            expect(ayuda.pasos.filter((p) => !esCierto(p))).toEqual([]);
          }
        }
      }
    }
  });

  it('en las restas dibuja lo que queda y lo que se quita, y todos los pasos son ciertos', () => {
    for (let a = 0; a <= 20; a++) {
      for (let b = 0; b <= a; b++) {
        for (const incognita of incognitas) {
          const ayuda = calcularAyuda(resta(a, b, incognita), 'RestasHasta20');

          expect(contar(ayuda, 'queda')).toBe(a - b);
          expect(contar(ayuda, 'quitado')).toBe(b);
          expect(ayuda.marcos).toHaveLength(Math.max(1, Math.ceil(a / HUECOS_POR_MARCO)));
          expect(ayuda.pasos.filter((p) => !esCierto(p))).toEqual([]);
        }
      }
    }
  });

  it('más allá de 20 no dibuja marcos, pero sigue explicando', () => {
    const ayuda = calcularAyuda(suma(15, 9), 'SumasHasta20');

    expect(ayuda.marcos).toEqual([]);
    expect(ayuda.pasos).toEqual(['15 + 5 = 20', '20 + 4 = 24']);
  });
});

describe('ayuda con números grandes', () => {
  const pasos = (problema: Problema, reto: TipoReto) => calcularAyuda(problema, reto).pasos;

  it('suma y resta por partes, de mayor a menor', () => {
    expect(pasos(suma(67, 25), 'SumasHasta100')).toEqual(['67 + 20 = 87', '87 + 5 = 92']);
    expect(pasos(suma(667, 258), 'SumasHasta1000')).toEqual(['667 + 200 = 867', '867 + 50 = 917', '917 + 8 = 925']);
    expect(pasos(resta(92, 25), 'RestasHasta100')).toEqual(['92 − 20 = 72', '72 − 5 = 67']);
  });

  it('para en la decena o la centena cuando la cruza', () => {
    expect(pasos(suma(67, 5), 'SumasHasta100')).toEqual(['67 + 3 = 70', '70 + 2 = 72']);
    expect(pasos(suma(670, 50), 'SumasHasta1000')).toEqual(['670 + 30 = 700', '700 + 20 = 720']);
    expect(pasos(resta(72, 5), 'RestasHasta100')).toEqual(['72 − 2 = 70', '70 − 3 = 67']);
    expect(pasos(resta(720, 50), 'RestasHasta1000')).toEqual(['720 − 20 = 700', '700 − 30 = 670']);
  });

  it('si no cruza nada, basta un paso', () => {
    expect(pasos(suma(62, 5), 'SumasHasta100')).toEqual(['62 + 5 = 67']);
    expect(pasos(suma(620, 200), 'SumasHasta1000')).toEqual(['620 + 200 = 820']);
    expect(pasos(resta(70, 5), 'RestasHasta70')).toEqual(['70 − 5 = 65']);
  });

  it('si falta el segundo número, junta los saltos', () => {
    expect(pasos(suma(67, 25, 'SegundoTermino'), 'SumasHasta100')).toEqual(['67 + 20 = 87', '87 + 5 = 92', '20 + 5 = 25']);
  });

  it('todos los pasos son ciertos y acaban en el resultado', () => {
    for (let a = 21; a <= 1000; a += 7) {
      for (let b = 1; b < a; b += 13) {
        const deSuma = pasos(suma(a, b), 'SumasHasta1000');
        const deResta = pasos(resta(a, b), 'RestasHasta1000');
        expect([...deSuma, ...deResta].filter((p) => !esCierto(p))).toEqual([]);
        expect(deSuma.at(-1)?.endsWith(`= ${a + b}`)).toBe(true);
        expect(deResta.at(-1)?.endsWith(`= ${a - b}`)).toBe(true);
      }
    }
  });
});

describe('apoyo antes de responder', () => {
  it.each<[string, Problema, TipoReto, Punto[][]]>([
    ['8 + 5 = ?', suma(8, 5), 'SumasHasta20', [marco(['primero', 8], ['segundo', 2]), marco(['segundo', 3])]],
    ['8 + ? = 10', suma(8, 2, 'SegundoTermino'), 'AmigosDel10', [marco(['primero', 8], ['falta', 2])]],
    ['? + 3 = 10', suma(7, 3, 'PrimerTermino'), 'AmigosDel10', [marco(['falta', 7], ['segundo', 3])]],
    ['6 + ? = 12', suma(6, 6, 'SegundoTermino'), 'Dobles', [marco(['primero', 6]), marco(['falta', 6])]],
    ['14 − 6 = ?', resta(14, 6), 'RestasHasta20', [marco(['queda', 8], ['quitado', 2]), marco(['quitado', 4])]],
    ['9 − ? = 4', resta(9, 5, 'SegundoTermino'), 'RestasHasta10', [marco(['queda', 4], ['falta', 5])]],
    ['? − 5 = 4', resta(9, 5, 'PrimerTermino'), 'RestasHasta10', [marco(['queda', 4], ['quitado', 5])]],
    ['67 + 5 = ?', suma(67, 5), 'SumasHasta100', []],
  ])('%s', (_, problema, reto, esperado) => {
    expect(marcosDeApoyo(problema, reto)).toEqual(esperado);
  });

  it('lo que falta es siempre la respuesta', () => {
    for (let a = 1; a <= 10; a++) {
      for (let b = 1; b <= 10; b++) {
        const problemas = [suma(a, b, 'PrimerTermino'), suma(a, b, 'SegundoTermino'), resta(a + b, b, 'SegundoTermino')];
        for (const problema of problemas) {
          const faltan = marcosDeApoyo(problema, 'SumasHasta20').flat().filter((p) => p === 'falta').length;
          expect(faltan).toBe(problema.respuestaCorrecta);
        }
      }
    }
  });
});
