import { expect, it } from 'vitest';
import { faseDe } from './segundoIntento';

it('solo hay un segundo intento, y solo si falla el primero', () => {
  expect(faseDe('ninguno', null, 3)).toBe('pregunta');
  expect(faseDe('acierto', null, 3)).toBe('acierto');
  expect(faseDe('fallo', null, 3)).toBe('otraVez');
  expect(faseDe('fallo', 3, 3)).toBe('acierto');
  expect(faseDe('fallo', 4, 3)).toBe('ayuda');
});
