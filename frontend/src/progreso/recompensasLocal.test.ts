import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { guardarProgreso } from './progresoLocal';
import { conseguidas, type Recompensas, SIN_RECOMPENSAS } from './recompensas';
import { diaDeHoy, guardarNivelAlcanzado, guardarRecompensas, leerRecompensas, reconocerNivelesAnteriores } from './recompensasLocal';

const CLAVE = 'calculo-mental:recompensas';

let guardado: Map<string, string>;

beforeEach(() => {
  guardado = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (clave: string) => guardado.get(clave) ?? null,
    setItem: (clave: string, valor: string) => guardado.set(clave, valor),
  });
});

afterEach(() => vi.unstubAllGlobals());

const COMPLETAS: Recompensas = {
  niveles: { AmigosDel10: 3, SumasHasta: 5 },
  rachas: { SumasHasta1000: { actual: 2, record: 14 } },
  fugazTerminada: true,
  fugaces: { jupiter: 6 },
  misiones: { total: 2, ultima: '2026-12-22' },
  dias: { total: 4, ultimo: '2026-12-23' },
  vistas: ['satelite', 'sol'],
};

describe('guardar y leer', () => {
  it('devuelve lo mismo que se guardó', () => {
    guardarRecompensas(COMPLETAS);
    expect(leerRecompensas()).toEqual(COMPLETAS);
  });

  it('sin nada guardado, o con algo roto, empieza de cero', () => {
    expect(leerRecompensas()).toEqual(SIN_RECOMPENSAS);
    for (const roto of ['{roto', '3', '[]', '"hola"', '{}']) {
      guardado.set(CLAVE, roto);
      expect(leerRecompensas()).toEqual(SIN_RECOMPENSAS);
    }
  });

  it('descarta solo lo que no se entiende', () => {
    guardado.set(
      CLAVE,
      JSON.stringify({
        ...COMPLETAS,
        niveles: { AmigosDel10: 3, Dobles: 9, SumasHasta: '5', Otro: 2 },
        rachas: { Dobles: { actual: 8, record: 3 }, SumasHasta1000: { actual: 2, record: 14 }, RestasHasta20: null },
        fugaces: { jupiter: 6, venus: 40 },
        misiones: { total: 'dos', ultima: '2026-12-22' },
        dias: { total: -1, ultimo: '2026-12-23' },
        vistas: ['satelite', 'inventada', 7],
      }),
    );

    expect(leerRecompensas()).toEqual({
      ...COMPLETAS,
      niveles: { AmigosDel10: 3 },
      misiones: { total: 0, ultima: '' },
      dias: { total: 0, ultimo: '' },
      vistas: ['satelite'],
    });
  });

  it('con el almacenamiento bloqueado, el juego sigue', () => {
    const bloqueado = () => {
      throw new Error('bloqueado');
    };
    vi.stubGlobal('localStorage', { getItem: bloqueado, setItem: bloqueado });

    expect(() => guardarRecompensas(COMPLETAS)).not.toThrow();
    expect(leerRecompensas()).toEqual(SIN_RECOMPENSAS);
  });
});

describe('niveles', () => {
  it('reconoce los que se alcanzaron antes de que hubiera pegatinas', () => {
    guardarProgreso('AmigosDel10', { nivel: 3, recientes: [] });
    guardarProgreso('RestasHasta50', { nivel: 2, recientes: [] });
    guardarProgreso('Dobles', { nivel: 1, recientes: [] });

    reconocerNivelesAnteriores();
    reconocerNivelesAnteriores();

    expect(conseguidas(leerRecompensas())).toEqual(['satelite', 'cohete', 'meteorito']);
  });

  it('alcanzar un nivel no toca lo demás', () => {
    guardarRecompensas(COMPLETAS);
    guardarNivelAlcanzado('Dobles', 2);
    guardarNivelAlcanzado('SumasHasta10', 1);

    expect(leerRecompensas()).toEqual({ ...COMPLETAS, niveles: { ...COMPLETAS.niveles, Dobles: 2 } });
  });
});

it('el día es el de la tablet, no el de Greenwich', () => {
  expect(diaDeHoy(new Date(2026, 11, 3, 23, 59))).toBe('2026-12-03');
  expect(diaDeHoy(new Date(2027, 0, 1, 0, 0))).toBe('2027-01-01');
});
