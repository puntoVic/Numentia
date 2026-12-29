import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type Pistas, reconocer } from './instalacion';

const TABLET = { toques: 5, ladoCorto: 800 };
const CELULAR = { toques: 5, ladoCorto: 390 };
const CHROME = 'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0';
const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';

describe('reconocer el dispositivo', () => {
  it.each<[string, Pistas, string, string]>([
    ['tablet Android', { agente: `Mozilla/5.0 (Linux; Android 10; K) ${CHROME} Safari/537.36`, ...TABLET }, 'android', 'esta tablet'],
    ['celular Android', { agente: `Mozilla/5.0 (Linux; Android 10; K) ${CHROME} Mobile Safari/537.36`, ...CELULAR }, 'android', 'este celular'],
    ['tablet Android que pide páginas de computadora', { agente: `Mozilla/5.0 (X11; Linux x86_64) ${CHROME} Safari/537.36`, ...TABLET }, 'android', 'esta tablet'],
    ['tablet Samsung', { agente: `Mozilla/5.0 (Linux; Android 11; SM-T510) AppleWebKit/537.36 SamsungBrowser/28.0 Chrome/130.0.0.0 Safari/537.36`, ...TABLET }, 'samsung', 'esta tablet'],
    ['iPhone', { agente: `${IOS} Version/26.1 Mobile/15E148 Safari/604.1`, ...CELULAR }, 'iphone', 'este iPhone'],
    ['iPad, que dice ser un Mac', { agente: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/26.1 Safari/605.1.15', ...TABLET }, 'ipad', 'este iPad'],
    ['Mac', { agente: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/26.1 Safari/605.1.15', toques: 0, ladoCorto: 900 }, 'computadora', 'esta computadora'],
    ['Windows con pantalla táctil', { agente: `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${CHROME} Safari/537.36`, toques: 10, ladoCorto: 1080 }, 'computadora', 'esta computadora'],
    ['Linux', { agente: `Mozilla/5.0 (X11; Linux x86_64) ${CHROME} Safari/537.36`, toques: 0, ladoCorto: 1080 }, 'computadora', 'esta computadora'],
  ])('%s', (_, pistas, guia, esto) => {
    expect(reconocer(pistas)).toEqual({ guia, esto, dentroDeOtraApp: false });
  });

  it.each([
    ['Facebook en Android', `Mozilla/5.0 (Linux; Android 14; SM-A546E; wv) ${CHROME} Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/480.0]`],
    ['Instagram en iPhone', `${IOS} Mobile/15E148 Instagram 350.0`],
    ['otra app en iPhone, que no se nombra', `${IOS} Mobile/15E148`],
  ])('dentro de otra aplicación: %s', (_, agente) => {
    expect(reconocer({ agente, ...CELULAR }).dentroDeOtraApp).toBe(true);
  });
});

describe('el botón de instalar', () => {
  let ventana: EventTarget;
  let modulo: typeof import('./instalacion');
  let estado: () => string;

  // Sin React: el gancho se queda con la función que dice cómo está.
  beforeEach(async () => {
    vi.resetModules();
    ventana = new EventTarget();
    vi.stubGlobal('window', ventana);
    vi.doMock('react', () => ({ useSyncExternalStore: (_: unknown, leer: () => string) => leer() }));
    modulo = await import('./instalacion');
    modulo.escucharInstalacion();
    estado = () => modulo.useInstalacion();
    return () => {
      vi.doUnmock('react');
      vi.unstubAllGlobals();
    };
  });

  const avisar = (outcome: string, prompt = vi.fn(() => Promise.resolve())) => {
    const evento = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt, userChoice: Promise.resolve({ outcome }) });
    ventana.dispatchEvent(evento);
    return { evento, prompt };
  };

  it('sin aviso del navegador, quedan los pasos', async () => {
    expect(estado()).toBe('pasos');
    await modulo.instalar();
    expect(estado()).toBe('pasos');
  });

  it('con aviso hay botón, y la franja del navegador no sale', () => {
    const { evento } = avisar('accepted');
    expect(estado()).toBe('boton');
    expect(evento.defaultPrevented).toBe(true);
  });

  it('si acepta, queda hecha; si no, vuelven los pasos y no se pregunta dos veces con el mismo aviso', async () => {
    avisar('accepted');
    await modulo.instalar();
    expect(estado()).toBe('hecha');

    const { prompt } = avisar('dismissed');
    await modulo.instalar();
    await modulo.instalar();
    expect(estado()).toBe('pasos');
    expect(prompt).toHaveBeenCalledOnce();
  });

  it('si el navegador falla al preguntar, quedan los pasos', async () => {
    avisar('accepted', vi.fn(() => Promise.reject(new Error('no'))));
    await modulo.instalar();
    expect(estado()).toBe('pasos');
  });

  it('también cuenta si la instala desde el menú del navegador', () => {
    avisar('dismissed');
    ventana.dispatchEvent(new Event('appinstalled'));
    expect(estado()).toBe('hecha');
  });
});
