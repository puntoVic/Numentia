import { afterEach, expect, it, vi } from 'vitest';
import { compartir, sePuedeCompartir } from './archivos';

afterEach(() => vi.unstubAllGlobals());

const conShare = (share: () => Promise<void>) => vi.stubGlobal('navigator', { canShare: () => true, share: vi.fn(share) });

it('comparte un archivo de texto', async () => {
  conShare(() => Promise.resolve());
  expect(await compartir('numentia-2026-12-28.txt', '{}')).toBe('enviado');

  const [{ files }] = vi.mocked(navigator.share).mock.calls[0] as [{ files: File[] }];
  expect([files[0]!.name, files[0]!.type, await files[0]!.text()]).toEqual(['numentia-2026-12-28.txt', 'text/plain', '{}']);
});

it('distingue que el adulto se arrepienta de que el navegador no pueda', async () => {
  conShare(() => Promise.reject(new DOMException('', 'AbortError')));
  expect(await compartir('a.txt', '')).toBe('cancelado');
  conShare(() => Promise.reject(new DOMException('', 'NotAllowedError')));
  expect(await compartir('a.txt', '')).toBe('imposible');
});

it('no se ofrece donde el navegador no sabe hacerlo', () => {
  vi.stubGlobal('navigator', {});
  expect(sePuedeCompartir()).toBe(false);
  vi.stubGlobal('navigator', { canShare: () => false });
  expect(sePuedeCompartir()).toBe(false);
});
