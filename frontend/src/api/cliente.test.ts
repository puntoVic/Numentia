import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { enviarJson, ErrorApi, mantenerServidorDespierto, PAUSAS_REINTENTO_MS } from './cliente';

const ARRANQUE_EN_FRIO_MS = 40_000;

/** Un servidor que responde al cabo de `ms`, y que se corta si vence el plazo, como hace fetch. */
const servidorQueTarda = (ms: number) =>
  vi.fn(
    (_url: string, opciones: RequestInit) =>
      new Promise<Response>((responder, rechazar) => {
        setTimeout(() => responder(Response.json({ listo: true })), ms);
        opciones.signal?.addEventListener('abort', () => rechazar(new DOMException('', 'TimeoutError')));
      }),
  );

beforeEach(() => {
  vi.useFakeTimers();
  // AbortSignal.timeout usa el reloj real: aquí se cambia por uno que obedece al reloj de la prueba.
  vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
    const control = new AbortController();
    setTimeout(() => control.abort(), ms);
    return control.signal;
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('cortes breves', () => {
  const sinConexion = () => Promise.reject(new TypeError('Failed to fetch'));
  const ocupado = () => Promise.resolve(new Response(null, { status: 429 }));
  const bien = () => Promise.resolve(Response.json({ listo: true }));

  it('reintenta solo hasta que el servidor responde', async () => {
    const fetch = vi.fn().mockImplementationOnce(sinConexion).mockImplementationOnce(ocupado).mockImplementation(bien);
    vi.stubGlobal('fetch', fetch);

    const respuesta = enviarJson('/api/motor/problemas/lote', {});
    await vi.advanceTimersByTimeAsync(3000);

    await expect(respuesta).resolves.toEqual({ listo: true });
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('avisa si después de varios intentos sigue sin responder', async () => {
    const fetch = vi.fn().mockImplementation(sinConexion);
    vi.stubGlobal('fetch', fetch);

    const respuesta = expect(enviarJson('/api/motor/problemas/lote', {})).rejects.toBeInstanceOf(ErrorApi);
    await vi.advanceTimersByTimeAsync(15_000);

    await respuesta;
    expect(fetch).toHaveBeenCalledTimes(PAUSAS_REINTENTO_MS.length + 1);
  });

  it('no insiste si la petición está mal hecha', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 400 }));
    vi.stubGlobal('fetch', fetch);

    await expect(enviarJson('/api/motor/problemas/lote', {})).rejects.toMatchObject({ estado: 400 });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe('servidor apagado', () => {
  it('espera a que arranque en vez de dar error', async () => {
    vi.stubGlobal('fetch', servidorQueTarda(ARRANQUE_EN_FRIO_MS));

    const respuesta = enviarJson('/api/motor/problemas/lote', {});
    await vi.advanceTimersByTimeAsync(ARRANQUE_EN_FRIO_MS);

    await expect(respuesta).resolves.toEqual({ listo: true });
  });

  it('si no arranca nunca, acaba avisando', async () => {
    vi.stubGlobal('fetch', servidorQueTarda(10 * 60_000));

    const respuesta = expect(enviarJson('/api/motor/problemas/lote', {})).rejects.toBeInstanceOf(ErrorApi);
    await vi.advanceTimersByTimeAsync(2 * 60_000);

    await respuesta;
  });

  it('se despierta al abrir la app y al volver a ella, pero no al salir', () => {
    const pagina = Object.assign(new EventTarget(), { visibilityState: 'visible' });
    const fetch = servidorQueTarda(100);
    vi.stubGlobal('document', pagina);
    vi.stubGlobal('fetch', fetch);
    const cambiarA = (estado: string) => {
      pagina.visibilityState = estado;
      pagina.dispatchEvent(new Event('visibilitychange'));
    };

    const parar = mantenerServidorDespierto();
    expect(fetch).toHaveBeenCalledTimes(2);

    cambiarA('hidden');
    expect(fetch).toHaveBeenCalledTimes(2);

    cambiarA('visible');
    expect(fetch).toHaveBeenCalledTimes(4);

    parar();
    cambiarA('visible');
    expect(fetch).toHaveBeenCalledTimes(4);
  });
});
