import { afterEach, expect, it, vi } from 'vitest';
import { vigilarVersion } from './actualizacion';

afterEach(() => vi.unstubAllGlobals());

function preparar({ conVersion, update = vi.fn(() => Promise.resolve()) }: { conVersion: boolean; update?: () => Promise<void> }) {
  const trabajador = Object.assign(new EventTarget(), {
    controller: conVersion ? {} : null,
    getRegistration: () => Promise.resolve({ update }),
  });
  const documento = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  vi.stubGlobal('navigator', { serviceWorker: trabajador });
  vi.stubGlobal('document', documento);
  const alLlegar = vi.fn();
  return {
    alLlegar,
    update,
    dejar: vigilarVersion(alLlegar),
    tomarControl: () => trabajador.dispatchEvent(new Event('controllerchange')),
    cambiarVisibilidad: async (estado: string) => {
      documento.visibilityState = estado;
      documento.dispatchEvent(new Event('visibilitychange'));
      await Promise.resolve();
    },
  };
}

it('avisa cuando otra versión toma el control', () => {
  const { alLlegar, tomarControl } = preparar({ conVersion: true });
  tomarControl();
  expect(alLlegar).toHaveBeenCalledOnce();
});

it('la primera instalación no es una versión nueva; la siguiente, sí', () => {
  const { alLlegar, tomarControl } = preparar({ conVersion: false });
  tomarControl();
  expect(alLlegar).not.toHaveBeenCalled();
  tomarControl();
  expect(alLlegar).toHaveBeenCalledOnce();
});

it('busca otra versión al volver a la app, no al salir', async () => {
  const { update, cambiarVisibilidad } = preparar({ conVersion: true });
  await cambiarVisibilidad('hidden');
  expect(update).not.toHaveBeenCalled();
  await cambiarVisibilidad('visible');
  expect(update).toHaveBeenCalledOnce();
});

it('sin conexión, o en un navegador que no guarda la app, el juego sigue', async () => {
  const { cambiarVisibilidad, alLlegar } = preparar({ conVersion: true, update: () => Promise.reject(new Error('sin red')) });
  await cambiarVisibilidad('visible');
  expect(alLlegar).not.toHaveBeenCalled();

  vi.stubGlobal('navigator', {});
  expect(() => vigilarVersion(alLlegar)()).not.toThrow();
});

it('al dejar de vigilar, no avisa más', () => {
  const { alLlegar, dejar, tomarControl } = preparar({ conVersion: true });
  dejar();
  tomarControl();
  expect(alLlegar).not.toHaveBeenCalled();
});
