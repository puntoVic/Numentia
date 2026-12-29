import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { apuntarBienvenida, hayQueDarLaBienvenida } from './bienvenidaLocal';
import { apuntarCopia, entenderCopia, escribirCopia, loDeAntes, nadaGuardado, recuperar, ultimaCopia } from './copiaLocal';
import { anadirNino, borrarTodo, elegirNino, hayQuePreguntar, leerNinos, quienJuega, turnoActual } from './ninosLocal';
import { guardarRango } from './progresoLocal';
import { SIN_RECOMPENSAS } from './recompensas';
import { guardarRecompensas } from './recompensasLocal';
import { guardarReservaFugaz } from './reservaLocal';

const almacenDePrueba = () => {
  const guardado = new Map<string, string>();
  return {
    guardado,
    get length() {
      return guardado.size;
    },
    key: (i: number) => [...guardado.keys()][i] ?? null,
    getItem: (clave: string) => guardado.get(clave) ?? null,
    setItem: (clave: string, valor: string) => void guardado.set(clave, valor),
    removeItem: (clave: string) => void guardado.delete(clave),
  };
};

let guardado: Map<string, string>;
let modo: string;

beforeEach(() => {
  const local = almacenDePrueba();
  guardado = local.guardado;
  modo = 'browser';
  vi.stubGlobal('localStorage', local);
  vi.stubGlobal('sessionStorage', almacenDePrueba());
  vi.stubGlobal('navigator', {});
  vi.stubGlobal('matchMedia', (consulta: string) => ({ matches: consulta === `(display-mode: ${modo})` }));
  elegirNino(1);
});

afterEach(() => vi.unstubAllGlobals());

const jugar = () => guardarRecompensas({ ...SIN_RECOMPENSAS, dias: { total: 3, ultimo: '2026-12-28' } });

it('sale en un dispositivo nuevo, hasta que se ve', () => {
  expect(hayQueDarLaBienvenida()).toBe(true);
  apuntarBienvenida();
  expect(hayQueDarLaBienvenida()).toBe(false);
});

it('las partidas que se preparan mientras se lee no cuentan como haber jugado', () => {
  guardarReservaFugaz(5, []);
  expect(guardado.size).toBeGreaterThan(0);
  expect(hayQueDarLaBienvenida()).toBe(true);
});

it('quien ya jugaba con una versión anterior no la ve, aunque no terminara ninguna partida', () => {
  guardarRango('SumasHasta', 20);
  expect(hayQueDarLaBienvenida()).toBe(false);
});

it.each(['fullscreen', 'standalone', 'minimal-ui'])('no sale en la app instalada (%s)', (instalada) => {
  modo = instalada;
  expect(hayQueDarLaBienvenida()).toBe(false);
});

it('tampoco en la app instalada de un iPhone, que lo dice de otra forma', () => {
  vi.stubGlobal('navigator', { standalone: true });
  expect(hayQueDarLaBienvenida()).toBe(false);
});

it('con el almacenamiento bloqueado no sale: saldría cada vez', () => {
  vi.stubGlobal('localStorage', {
    getItem: () => {
      throw new Error('bloqueado');
    },
  });
  expect(hayQueDarLaBienvenida()).toBe(false);
  expect(apuntarBienvenida).not.toThrow();
});

it('la copia de seguridad no la lleva', () => {
  jugar();
  apuntarBienvenida();
  expect(escribirCopia()).not.toContain('bienvenida');
});

it('borrarlo todo deja el dispositivo como nuevo, y vuelve a salir', () => {
  apuntarBienvenida();
  jugar();
  anadirNino('zum');
  elegirNino(2);
  jugar();
  apuntarCopia();
  const lectura = entenderCopia(escribirCopia());
  recuperar(lectura.tipo === 'copia' ? lectura.copia : (null as never));
  guardado.set('de-otra-web', 'se queda');
  expect(loDeAntes()).not.toBeNull();
  const turno = turnoActual();

  borrarTodo();

  expect([...guardado.keys()]).toEqual(['de-otra-web']);
  expect(nadaGuardado()).toBe(true);
  expect(ultimaCopia()).toBeNull();
  expect(leerNinos()).toEqual([{ id: 1, dibujo: 'bip' }]);
  expect(quienJuega().id).toBe(1);
  expect(hayQuePreguntar()).toBe(false);
  expect(turnoActual()).not.toBe(turno); // Lo que estaba en camino ya no se guarda.
  expect(hayQueDarLaBienvenida()).toBe(true);
});
