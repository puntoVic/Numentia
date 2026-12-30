import { expect, it } from 'vitest';
import { huellaDe } from './huella';

const datos = { diario: '[]', recompensas: '{"dias":{"total":3},"vistas":["a","b"]}', 'rango:SumasHasta': '50', 'fugaz:config': '{}' };
const huella = huellaDe({ dibujo: 'bip', datos });

it('no depende del orden ni de lo que se toca sin jugar', () => {
  expect(huellaDe({ dibujo: 'bip', datos: { recompensas: datos.recompensas, diario: '[]' } })).toBe(huella);
  expect(huellaDe({ dibujo: 'bip', datos: { ...datos, 'rango:SumasHasta': '100', recompensas: '{"dias":{"total":3},"vistas":[]}' } })).toBe(huella);
});

it('cambia con el dibujo y con cualquier cosa que se consiga jugando', () => {
  expect(huellaDe({ dibujo: 'nube', datos })).not.toBe(huella);
  expect(huellaDe({ dibujo: 'bip', datos: { ...datos, diario: '[1]' } })).not.toBe(huella);
  expect(huellaDe({ dibujo: 'bip', datos: { ...datos, dominio: '[]' } })).not.toBe(huella);
  expect(huellaDe({ dibujo: 'bip', datos: { ...datos, recompensas: '{"dias":{"total":4},"vistas":["a","b"]}' } })).not.toBe(huella);
});

it('no se repite entre muchos textos parecidos', () => {
  const huellas = Array.from({ length: 50_000 }, (_, i) => huellaDe({ dibujo: 'bip', datos: { diario: String(i).padStart(6, '0') } }));
  expect(new Set(huellas).size).toBe(huellas.length);
});
