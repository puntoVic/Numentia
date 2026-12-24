import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONFIG_INICIAL } from '../juego/fugaz';
import {
  guardarConfigFugaz,
  guardarDominio,
  guardarProgreso,
  guardarRango,
  leerConfigFugaz,
  leerDominio,
  leerNivel,
  leerProgreso,
  leerRango,
} from './progresoLocal';

const CLAVE = 'calculo-mental:fugaz:config';

let guardado: Map<string, string>;

beforeEach(() => {
  guardado = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (clave: string) => guardado.get(clave) ?? null,
    setItem: (clave: string, valor: string) => guardado.set(clave, valor),
  });
});

afterEach(() => vi.unstubAllGlobals());

describe('nivel y respuestas sin contar', () => {
  const CLAVE_DOBLES = 'calculo-mental:progreso:Dobles';

  it('distingue a quien nunca ha jugado de quien está en el nivel 1', () => {
    expect(leerProgreso('Dobles')).toEqual({ nivel: null, recientes: [] });
    expect(leerNivel('Dobles')).toBe(1);

    guardarProgreso('Dobles', { nivel: 1, recientes: [] });
    expect(leerProgreso('Dobles').nivel).toBe(1);
  });

  it('conserva lo que guardó la versión anterior', () => {
    const recientes = [{ nivel: 4, correcto: true, tiempoMs: 2300 }];
    guardado.set(CLAVE_DOBLES, JSON.stringify({ nivel: 4, recientes }));

    expect(leerProgreso('Dobles')).toEqual({ nivel: 4, recientes });
  });

  it('desbloquea un reto con un tiempo que el motor no admitía', () => {
    guardado.set(CLAVE_DOBLES, JSON.stringify({ nivel: 2, recientes: [{ nivel: 2, correcto: true, tiempoMs: 2_700_000 }] }));

    expect(leerProgreso('Dobles').recientes).toEqual([{ nivel: 2, correcto: true, tiempoMs: 600_000 }]);
  });

  it('guarda cuándo respondió, y si la fecha no se entiende conserva la respuesta sin ella', () => {
    const conFecha = { nivel: 2, correcto: true, tiempoMs: 900, respondidoEn: '2026-12-23T17:00:00.000Z' };
    guardado.set(CLAVE_DOBLES, JSON.stringify({ nivel: 2, recientes: [conFecha, { ...conFecha, respondidoEn: 'ayer' }] }));

    expect(leerProgreso('Dobles').recientes).toEqual([conFecha, { nivel: 2, correcto: true, tiempoMs: 900 }]);
  });

  it('descarta lo que no se entiende', () => {
    guardado.set(CLAVE_DOBLES, JSON.stringify({ nivel: 9, recientes: [null, 3, { nivel: 1 }, { nivel: 7, correcto: true, tiempoMs: 1 }] }));
    expect(leerProgreso('Dobles')).toEqual({ nivel: null, recientes: [] });

    guardado.set(CLAVE_DOBLES, '{roto');
    expect(leerProgreso('Dobles')).toEqual({ nivel: null, recientes: [] });
  });
});

describe('dominio', () => {
  const bien = { habilidad: 'dobles-hasta-5', probabilidad: 0.42, respuestas: 3, practicadaEn: '2026-12-22T17:00:00.123+00:00' };

  it('devuelve lo que se guardó', () => {
    expect(leerDominio()).toEqual([]);
    guardarDominio([bien]);
    expect(leerDominio()).toEqual([bien]);
  });

  it.each([
    ['vacía', null],
    ['con otro nombre', { ...bien, habilidad: 'Dobles hasta 5' }],
    ['imposible', { ...bien, probabilidad: 1.2 }],
    ['sin probabilidad', { ...bien, probabilidad: null }],
    ['sin respuestas', { ...bien, respuestas: 0 }],
    ['sin fecha', { ...bien, practicadaEn: 'ayer' }],
  ])('descarta una habilidad %s y conserva las demás', (_, mal) => {
    guardado.set('calculo-mental:dominio', JSON.stringify([mal, bien]));

    expect(leerDominio()).toEqual([bien]);
  });
});

describe('rango de sumas y restas', () => {
  it('empieza en 10 y recuerda el último de cada juego por separado', () => {
    guardarRango('SumasHasta', 200);

    expect(leerRango('SumasHasta')).toBe(200);
    expect(leerRango('RestasHasta')).toBe(10);
  });

  it('ignora un rango que no existe', () => {
    guardado.set('calculo-mental:rango:SumasHasta', '60');

    expect(leerRango('SumasHasta')).toBe(10);
  });
});

describe('configuración de «Números fugaces»', () => {
  it('recuerda la última elección', () => {
    guardarConfigFugaz({ cantidad: 5, velocidad: 'jupiter' });

    expect(leerConfigFugaz()).toEqual({ cantidad: 5, velocidad: 'jupiter' });
  });

  it.each([
    ['tortuga', 'venus'],
    ['conejo', 'tierra'],
    ['guepardo', 'jupiter'],
  ])('conserva la elección guardada con el nombre antiguo: %s es ahora %s', (antiguo, planeta) => {
    guardado.set(CLAVE, JSON.stringify({ cantidad: 4, velocidad: antiguo }));

    expect(leerConfigFugaz()).toEqual({ cantidad: 4, velocidad: planeta });
  });

  it('empieza con la configuración inicial si no hay nada guardado o no se entiende', () => {
    expect(leerConfigFugaz()).toEqual(CONFIG_INICIAL);

    guardado.set(CLAVE, JSON.stringify({ cantidad: 99, velocidad: 'pluton' }));
    expect(leerConfigFugaz()).toEqual(CONFIG_INICIAL);
  });
});
