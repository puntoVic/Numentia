import { describe, expect, it } from 'vitest';
import { RANGOS } from '../api/contratos';
import { cifrasMaximas, ejemploDe, type JuegoConRango, juegoDe, numeroMayor, retoCon } from './retos';

const JUEGOS_CON_RANGO: JuegoConRango[] = ['SumasHasta', 'RestasHasta'];
const NIVELES = [1, 2, 3, 4, 5];

describe('retos con rango', () => {
  it('cada rango es un reto propio', () => {
    expect(retoCon('SumasHasta', 70)).toBe('SumasHasta70');
    expect(juegoDe('RestasHasta1000')).toBe('RestasHasta');
    expect(numeroMayor('RestasHasta1000')).toBe(1000);
  });

  it('«Completa 10» no es un rango, aunque su nombre acabe en número', () => {
    expect(juegoDe('AmigosDel10')).toBe('AmigosDel10');
    expect(numeroMayor('AmigosDel10')).toBe(20);
  });

  it('«Puntos relámpago» es su propio juego y llega a 20', () => {
    expect(juegoDe('PuntosRelampago')).toBe('PuntosRelampago');
    expect(numeroMayor('PuntosRelampago')).toBe(20);
  });

  it('«La balanza» es su propio juego, y deja escribir 13 o 23: son los errores que corrige', () => {
    expect(juegoDe('Balanza')).toBe('Balanza');
    expect(cifrasMaximas('Balanza')).toBe(2);
  });

  it('se pueden teclear las cifras del número más grande', () => {
    expect([cifrasMaximas('SumasHasta10'), cifrasMaximas('SumasHasta100'), cifrasMaximas('RestasHasta1000')]).toEqual([2, 3, 4]);
    expect(cifrasMaximas('Dobles')).toBe(2);
  });
});

describe('ejemplos de las tarjetas', () => {
  it('hay uno distinto por nivel en cada reto', () => {
    for (const reto of ['AmigosDel10', 'Dobles', 'Balanza', 'Duelo', 'Maquina', ...JUEGOS_CON_RANGO.flatMap((j) => RANGOS.map((r) => retoCon(j, r)))] as const) {
      const ejemplos = NIVELES.map((n) => ejemploDe(reto, n));
      expect(ejemplos.every((e) => e !== ''), reto).toBe(true);
      expect(new Set(ejemplos).size, reto).toBe(NIVELES.length);
    }
  });

  it('desde 30 están en la mitad alta de su rango y no se pasan', () => {
    for (const rango of RANGOS.filter((r) => r >= 30)) {
      for (const nivel of NIVELES) {
        const [a = 0, b = 0] = ejemploDe(retoCon('SumasHasta', rango), nivel).split(' + ').map(Number);
        expect(a + b).toBeLessThanOrEqual(rango);
        expect(a + b).toBeGreaterThanOrEqual(rango / 2);
        expect(ejemploDe(retoCon('RestasHasta', rango), nivel)).toBe(`${a + b} − ${b}`);
      }
    }
  });
});
