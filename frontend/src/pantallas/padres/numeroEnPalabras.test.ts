import { describe, expect, it } from 'vitest';
import { numeroParaEntrar } from './numeroEnPalabras';

/** Devuelve esos valores en orden, como si los hubiera sacado el azar. */
const azarFijo = (...valores: number[]) => () => valores.shift()!;

describe('el número de la puerta', () => {
  it.each<[string, string, number[]]>([
    ['2131', 'dos mil ciento treinta y uno', [0, 0, 0, 0]],
    ['9999', 'nueve mil novecientos noventa y nueve', [0.999, 0.999, 0.999, 0.999]],
    ['5555', 'cinco mil quinientos cincuenta y cinco', [0.4, 0.45, 0.3, 0.45]],
  ])('%s: %s', (cifras, palabras, valores) => expect(numeroParaEntrar(azarFijo(...valores))).toEqual({ cifras, palabras }));

  it('siempre tiene cuatro cifras, ningún cero y todas sus palabras', () => {
    for (let i = 0; i < 2000; i++) {
      const { cifras, palabras } = numeroParaEntrar();
      expect(cifras).toMatch(/^[2-9][1-9][3-9][1-9]$/);
      expect(palabras).toMatch(/^[a-z]+ mil [a-z]+ [a-z]+ y [a-z]+$/);
      expect(palabras).not.toContain('undefined');
    }
  });
});
