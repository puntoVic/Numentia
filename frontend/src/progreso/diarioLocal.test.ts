import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProblemaEnCola } from '../juego/juego';
import { anotarReto, anotarRondaFugaz, DIAS_GUARDADOS, leerDiario } from './diarioLocal';

const CLAVE = 'calculo-mental:diario';
let guardado: Map<string, string>;

beforeEach(() => {
  guardado = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (clave: string) => guardado.get(clave) ?? null,
    setItem: (clave: string, valor: string) => guardado.set(clave, valor),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const suma = (a: number, b: number, nivel = 3): ProblemaEnCola => ({
  a,
  operador: 'Suma',
  b,
  resultado: a + b,
  incognita: 'Resultado',
  nivel,
  enunciado: '',
  respuestaCorrecta: a + b,
  reto: 'SumasHasta20',
  apoyo: 'Completo',
});

/** Al mediodía en la hora de la tablet. */
const responder = (dia: string, problema: ProblemaEnCola, correcta: boolean) =>
  anotarReto({ problema, correcta, respondidoEn: new Date(`${dia}T12:00:00`).toISOString() });

describe('el diario', () => {
  it('suma lo de cada nivel en su día, y recuerda las cuentas falladas', () => {
    responder('2026-12-28', suma(8, 5), false);
    responder('2026-12-28', suma(9, 4), true);
    responder('2026-12-28', suma(8, 5), false);
    responder('2026-12-28', suma(7, 6, 4), true);

    expect(leerDiario()).toEqual([
      {
        dia: '2026-12-28',
        retos: [
          { reto: 'SumasHasta20', nivel: 3, respuestas: 3, aciertos: 1, fallos: [{ cuenta: '8 + 5', veces: 2 }] },
          { reto: 'SumasHasta20', nivel: 4, respuestas: 1, aciertos: 1, fallos: [] },
        ],
        fugaces: { respuestas: 0, aciertos: 0 },
      },
    ]);
  });

  it('lo último que practicó va al final', () => {
    responder('2026-12-28', suma(8, 5, 3), true);
    responder('2026-12-28', suma(7, 6, 4), true);
    responder('2026-12-28', suma(8, 5, 3), true);
    expect(leerDiario()[0]!.retos.map((p) => p.nivel)).toEqual([4, 3]);
  });

  it('el día es el de la tablet, no el de Londres', () => {
    anotarReto({ problema: suma(8, 5), correcta: true, respondidoEn: new Date(2026, 11, 28, 23, 50).toISOString() });
    anotarReto({ problema: suma(8, 5), correcta: true, respondidoEn: new Date(2026, 11, 29, 0, 10).toISOString() });
    expect(leerDiario().map((d) => d.dia)).toEqual(['2026-12-28', '2026-12-29']);
  });

  it('«Números fugaces» también cuenta como haber jugado', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 28, 18) });
    anotarRondaFugaz(true);
    anotarRondaFugaz(false);
    expect(leerDiario()).toEqual([{ dia: '2026-12-28', retos: [], fugaces: { respuestas: 2, aciertos: 1 } }]);
  });

  it('guarda los últimos días jugados, y un reloj atrasado no borra ninguno de los recientes', () => {
    const dia = (i: number) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
    for (let i = 0; i < DIAS_GUARDADOS + 3; i++) {
      responder(dia(i), suma(8, 5), true);
    }
    expect(leerDiario()).toHaveLength(DIAS_GUARDADOS);
    expect(leerDiario()[0]!.dia).toBe(dia(3));

    responder('2019-01-01', suma(8, 5), true);
    expect(leerDiario().at(-1)!.dia).toBe(dia(DIAS_GUARDADOS + 2));
    expect(leerDiario()).toHaveLength(DIAS_GUARDADOS);
  });
});

describe('un diario estropeado', () => {
  it.each(['no es json', '{}', 'null', '[null, 3, {"dia": "ayer", "retos": [], "fugaces": {}}]'])('%s: se empieza de nuevo', (texto) => {
    guardado.set(CLAVE, texto);
    expect(leerDiario()).toEqual([]);
    responder('2026-12-28', suma(8, 5), true);
    expect(leerDiario()).toHaveLength(1);
  });

  it('se descarta solo lo que no se entiende', () => {
    const buena = { reto: 'Dobles', nivel: 2, respuestas: 3, aciertos: 2, fallos: [{ cuenta: '8 + 8', veces: 1 }] };
    const malas = [
      { ...buena, reto: 'Ajedrez' },
      { ...buena, nivel: 9 },
      { ...buena, aciertos: 4 },
      { ...buena, fallos: [{ cuenta: 8 }] },
      null,
    ];
    guardado.set(CLAVE, JSON.stringify([{ dia: '2026-12-28', retos: [...malas, buena], fugaces: { respuestas: 0, aciertos: 0 } }]));
    expect(leerDiario()[0]!.retos).toEqual([buena]);
  });

  it('sin sitio en la tablet, el juego sigue', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    });
    expect(() => responder('2026-12-28', suma(8, 5), true)).not.toThrow();
  });
});
