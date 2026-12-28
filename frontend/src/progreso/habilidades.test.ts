/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GRUPOS, habilidadDe, UMBRAL_DOMINADA } from './habilidades';
import { RETOS } from './retos';

const delMotor = (archivo: string) =>
  readFileSync(new URL(`../../../backend/src/CalculoMental.Domain/Aprendizaje/${archivo}`, import.meta.url), 'utf8').replace(/\s+/g, ' ');

describe('las habilidades son las del motor', () => {
  const catalogo = delMotor('CatalogoHabilidades.cs');

  it.each(RETOS)('%s', (reto) => {
    const [grupo, pasos] = GRUPOS[reto];
    const lista = pasos.map((p) => `"${p}"`).join(', ');
    const conRango = new RegExp(`TipoReto\\.${reto}\\b[^=]*=> ConRango\\("${grupo}"\\)`);

    if (conRango.test(catalogo)) {
      expect(catalogo).toContain(`Niveles(grupo, ${lista})`);
    } else {
      expect(catalogo).toContain(`TipoReto.${reto} => Niveles("${grupo}", ${lista})`);
    }
  });

  it('y también desde cuándo una está dominada', () => {
    expect(delMotor('ReglasBkt.cs')).toContain(`UmbralDominada { get; init; } = ${UMBRAL_DOMINADA};`);
  });

  it('cada nivel tiene la suya', () => {
    expect(habilidadDe('SumasHasta20', 3)).toBe('suma-20-al-8-o-9');
    expect(habilidadDe('SumasHasta50', 1)).toBe(habilidadDe('SumasHasta100', 1));
  });
});
