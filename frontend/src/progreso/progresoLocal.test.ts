import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONFIG_INICIAL } from '../juego/fugaz';
import { guardarConfigFugaz, leerConfigFugaz } from './progresoLocal';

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
