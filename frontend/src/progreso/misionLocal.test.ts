import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DominioHabilidad, ResultadoReciente } from '../api/contratos';
import { anotarRespuesta, hayMision, solicitudDeMision } from './misionLocal';
import { guardarDominio, guardarProgreso, leerDominio, leerProgreso } from './progresoLocal';

beforeEach(() => {
  const guardado = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (clave: string) => guardado.get(clave) ?? null,
    setItem: (clave: string, valor: string) => guardado.set(clave, valor),
  });
});

afterEach(() => vi.unstubAllGlobals());

const habilidad = (nombre: string): DominioHabilidad => ({
  habilidad: nombre,
  probabilidad: 0.5,
  respuestas: 4,
  practicadaEn: '2026-12-22T17:00:00+00:00',
});

const respuesta = (tiempoMs: number): ResultadoReciente => ({
  nivel: 2,
  correcto: true,
  tiempoMs,
  respondidoEn: '2026-12-23T17:00:00.000Z',
});

describe('cuándo hay misión', () => {
  it('a partir de tres habilidades practicadas', () => {
    guardarProgreso('Dobles', { nivel: 2, recientes: [] });
    guardarDominio(['dobles-hasta-5', 'dobles-hasta-10'].map(habilidad));
    expect(hayMision()).toBe(false);

    guardarDominio(['dobles-hasta-5', 'dobles-hasta-10', 'suma-10-directa'].map(habilidad));
    expect(hayMision()).toBe(true);
  });

  it('no la hay si se perdió a qué retos ha jugado: el motor no sabría de dónde elegir', () => {
    guardarDominio(['dobles-hasta-5', 'dobles-hasta-10', 'suma-10-directa'].map(habilidad));
    expect(hayMision()).toBe(false);
  });
});

describe('lo que se manda al motor', () => {
  it('solo los retos a los que ha jugado, con sus respuestas sin contar', () => {
    guardarProgreso('Dobles', { nivel: 2, recientes: [respuesta(900)] });
    guardarProgreso('SumasHasta50', { nivel: 1, recientes: [] });
    guardarDominio([habilidad('dobles-hasta-5')]);

    expect(solicitudDeMision()).toEqual({
      retos: [
        { reto: 'Dobles', recientes: [respuesta(900)] },
        { reto: 'SumasHasta50', recientes: [] },
      ],
      dominio: [habilidad('dobles-hasta-5')],
    });
  });

  it('no pasa de lo que el motor admite: van las últimas', () => {
    guardarProgreso('Dobles', { nivel: 2, recientes: Array.from({ length: 84 }, (_, i) => respuesta(i)) });

    const { recientes } = solicitudDeMision().retos[0]!;
    expect([recientes.length, recientes[0]?.tiempoMs, recientes[49]?.tiempoMs]).toEqual([50, 34, 83]);
  });
});

it('una respuesta de la misión espera con las de su reto, y no cambia ni el nivel ni el dominio', () => {
  guardarProgreso('Dobles', { nivel: 3, recientes: [respuesta(1)] });
  guardarDominio([habilidad('dobles-hasta-5')]);

  anotarRespuesta('Dobles', respuesta(2));

  expect(leerProgreso('Dobles')).toEqual({ nivel: 3, recientes: [respuesta(1), respuesta(2)] });
  expect(leerDominio()).toEqual([habilidad('dobles-hasta-5')]);
});
