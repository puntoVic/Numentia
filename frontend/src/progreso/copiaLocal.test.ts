import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  apuntarCopia,
  type Copia,
  diasSinCopia,
  entenderCopia,
  escribirCopia,
  hayPartidasDespues,
  loDeAntes,
  nadaGuardado,
  nadieHaTerminado,
  nombreDelArchivo,
  recompensasDe,
  recuperar,
  ultimaCopia,
} from './copiaLocal';
import { anotarRondaFugaz, leerDiario } from './diarioLocal';
import { anadirNino, elegirNino, hayQuePreguntar, leerNinos, olvidarQuien, quienJuega, quitarNino, sacarTodo } from './ninosLocal';
import { guardarDominio, guardarProgreso, guardarRango, leerProgreso } from './progresoLocal';
import { SIN_RECOMPENSAS } from './recompensas';
import { guardarRecompensas, leerRecompensas } from './recompensasLocal';
import { guardarReservaFugaz, leerReservaFugaz } from './reservaLocal';

let guardado: Map<string, string>;

const almacenDePrueba = (mapa: Map<string, string>) => ({
  get length() {
    return mapa.size;
  },
  key: (i: number) => [...mapa.keys()][i] ?? null,
  getItem: (clave: string) => mapa.get(clave) ?? null,
  setItem: (clave: string, valor: string) => void mapa.set(clave, valor),
  removeItem: (clave: string) => void mapa.delete(clave),
});

beforeEach(() => {
  guardado = new Map();
  vi.stubGlobal('localStorage', almacenDePrueba(guardado));
  vi.stubGlobal('sessionStorage', almacenDePrueba(new Map()));
  vi.useFakeTimers({ now: new Date('2026-12-28T17:05:00') });
  elegirNino(1);
  olvidarQuien();
});

afterEach(() => {
  elegirNino(1);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Lo que guarda quien ha jugado `dias` días. */
function jugar(nivel: number, dias: number, ultimo = '2026-12-28'): void {
  guardarProgreso('Dobles', { nivel, recientes: [] });
  guardarDominio([{ habilidad: 'dobles-hasta-5', probabilidad: 0.9, respuestas: 14, practicadaEn: '2026-12-28T10:00:00Z' }]);
  guardarRango('SumasHasta', 100);
  guardarRecompensas({ ...SIN_RECOMPENSAS, niveles: { Dobles: nivel }, dias: { total: dias, ultimo } });
  anotarRondaFugaz(true);
  guardarReservaFugaz(3, [{ numeros: [1, 2, 3], suma: 6 }]);
}

function dosHermanos(): void {
  jugar(4, 9);
  anadirNino('chispa');
  elegirNino(2);
  jugar(1, 3);
  elegirNino(1);
}

/** Lo de los niños, sin las partidas preparadas ni lo que la app recuerda de sus copias. */
const loDeLosNinos = () => [...guardado].filter(([clave]) => clave.startsWith('calculo-mental:') && !clave.includes('reserva:')).sort();

const leida = (texto = escribirCopia()): Copia => {
  const lectura = entenderCopia(texto);
  if (lectura.tipo !== 'copia') {
    throw new Error(lectura.tipo);
  }
  return lectura.copia;
};

describe('el archivo', () => {
  it('es un .txt con el día en el nombre: Chrome no deja compartir un .json', () => {
    expect(nombreDelArchivo()).toBe('numentia-2026-12-28.txt');
  });

  it('lleva lo de todos, sin las partidas preparadas, y escribirlo no cambia nada', () => {
    dosHermanos();
    const antes = new Map(guardado);
    const texto = escribirCopia();

    expect(leida(texto).ninos.map((n) => [n.id, n.dibujo, recompensasDe(n).dias.total])).toEqual([
      [1, 'bip', 9],
      [2, 'chispa', 3],
    ]);
    expect(texto).not.toContain('reserva');
    expect(guardado).toEqual(antes);
  });

  it('en otro dispositivo deja lo mismo que había, y pregunta quién juega', () => {
    dosHermanos();
    const texto = escribirCopia();
    const esperado = loDeLosNinos();
    guardado.clear();

    expect(recuperar(leida(texto))).toBe(true);
    expect(loDeLosNinos()).toEqual(esperado);
    expect(hayQuePreguntar()).toBe(true);
    elegirNino(2);
    expect(leerProgreso('Dobles').nivel).toBe(1);
    expect(leerDiario()).toHaveLength(1);
  });

  // Este archivo no se cambia: es el que tienen guardado las familias. Si deja de leerse, hay que saber leer los dos.
  it('se siguen leyendo las copias del primer formato', () => {
    const copia = leida(
      `{"leeme":"…","app":"numentia","formato":1,"hecha":"2026-12-28T23:05:00.000Z","ninos":[{"id":1,"dibujo":"cubo","datos":{"progreso:Dobles":"{\\"nivel\\":3,\\"recientes\\":[]}","rango:SumasHasta":"100","fugaz:config":"{\\"cantidad\\":4,\\"velocidad\\":\\"tierra\\"}","recompensas":"{\\"niveles\\":{\\"Dobles\\":3},\\"dias\\":{\\"total\\":7,\\"ultimo\\":\\"2026-12-28\\"}}"}}]}`,
    );
    recuperar(copia);
    expect(leerNinos()).toEqual([{ id: 1, dibujo: 'cubo' }]);
    expect(leerProgreso('Dobles').nivel).toBe(3);
    expect(leerRecompensas()).toMatchObject({ niveles: { Dobles: 3 }, dias: { total: 7 } });
  });

  it('una de una versión más nueva se reconoce, aunque no se entienda', () => {
    expect(entenderCopia('{"app":"numentia","formato":2,"otra":"cosa"}')).toEqual({ tipo: 'masNueva' });
  });

  it('lo que no es una copia, o está incompleto, no pasa', () => {
    dosHermanos();
    const buena = JSON.parse(escribirCopia()) as { ninos: { datos: object }[] };
    const [primero] = buena.ninos;
    const conDatos = (datos: unknown) => ({ ...buena, ninos: [{ ...primero, datos }] });
    const malos: unknown[] = [
      null,
      [],
      {},
      7,
      { ...buena, app: 'otra' },
      { ...buena, formato: '1' },
      { ...buena, hecha: 'ayer' },
      { ...buena, hecha: undefined },
      { ...buena, ninos: [] },
      { ...buena, ninos: {} },
      { ...buena, ninos: [null] },
      { ...buena, ninos: [primero, primero] },
      { ...buena, ninos: [{ ...primero, id: 0 }] },
      { ...buena, ninos: [{ ...primero, id: '1' }] },
      { ...buena, ninos: [{ ...primero, dibujo: 3 }] },
      conDatos(null),
      conDatos(undefined),
      conDatos({ dominio: 5 }),
      conDatos({ ninos: '[]' }),
      conDatos({ 'nino:2:dominio': '[]' }),
      conDatos({ 'con espacios': '[]' }),
    ];

    expect(malos.map((m) => entenderCopia(JSON.stringify(m)).tipo)).toEqual(malos.map(() => 'noEs'));
    const texto = escribirCopia();
    expect(['', 'hola', texto.slice(0, -1), texto.slice(0, texto.length / 2)].map((t) => entenderCopia(t).tipo)).toEqual(Array(4).fill('noEs'));
    expect(entenderCopia(JSON.stringify(buena)).tipo).toBe('copia');
  });

  it('un dibujo que esta versión no conoce no hace desaparecer al niño', () => {
    dosHermanos();
    recuperar(leida(escribirCopia().replace('"chispa"', '"dragon"')));
    expect(leerNinos()).toHaveLength(2);
    expect(leerNinos()[1]).toMatchObject({ id: 2, dibujo: expect.not.stringMatching('dragon') as string });
  });
});

describe('recuperar', () => {
  it('cambia todo lo que había, también lo de un niño que no está en la copia', () => {
    jugar(2, 3);
    const copia = leida();
    const deLaCopia = loDeLosNinos().filter(([clave]) => clave !== 'calculo-mental:ninos');
    anadirNino('nube');
    elegirNino(2);
    jugar(5, 20);

    recuperar(copia);
    expect(quienJuega().id).toBe(1);
    expect(loDeLosNinos().filter(([clave]) => clave !== 'calculo-mental:ninos')).toEqual(deLaCopia);
    expect(leerReservaFugaz(3)).toBeNull(); // Las preparadas eran de otro nivel.
    anadirNino('zum');
    expect(leerNinos()[1]!.id).toBe(3); // El número 2 ya fue de otro niño.
  });

  it('se puede volver a lo de antes, y otra vez a la copia', () => {
    jugar(2, 3);
    const copia = leida();
    const deLaCopia = loDeLosNinos();
    jugar(5, 20);
    const deAhora = loDeLosNinos();
    const sinLista = (l: [string, string][]) => l.filter(([clave]) => clave !== 'calculo-mental:ninos');

    recuperar(copia);
    expect(sinLista(loDeLosNinos())).toEqual(deLaCopia);
    recuperar(loDeAntes()!);
    expect(sinLista(loDeLosNinos())).toEqual(deAhora);
    recuperar(loDeAntes()!);
    expect(sinLista(loDeLosNinos())).toEqual(deLaCopia);
  });

  it('para volver hay siete días', () => {
    jugar(2, 3);
    recuperar(leida());
    vi.setSystemTime(new Date('2027-01-04T17:00:00'));
    expect(loDeAntes()).not.toBeNull();
    vi.setSystemTime(new Date('2027-01-04T17:06:00'));
    expect(loDeAntes()).toBeNull();
  });

  it('en un dispositivo nuevo no hay nada a lo que volver', () => {
    jugar(2, 3);
    const texto = escribirCopia();
    guardado.clear();
    recuperar(leida(texto));
    expect(loDeAntes()).toBeNull();
  });

  it('si no cabe, falle donde falle, todo queda como estaba y se puede seguir volviendo a lo de antes', () => {
    jugar(1, 1);
    const vieja = leida();
    dosHermanos();
    const copia = leida();
    recuperar(vieja); // Lo de antes son los dos hermanos.
    const antes = loDeAntes()!;
    const ninos = loDeLosNinos();
    const escrituras = 2 + // Lo de antes y la lista.
      copia.ninos.reduce((n, { datos }) => n + Object.keys(datos).length, 0);

    for (let hasta = 0; hasta < escrituras; hasta++) {
      const { setItem } = localStorage;
      let quedan = hasta;
      let lleno = false;
      // No cabe una vez: al volver a poner lo que había, sí, porque ya cabía.
      localStorage.setItem = (clave, valor) => {
        if (!lleno && quedan-- === 0) {
          lleno = true;
          throw new DOMException('lleno', 'QuotaExceededError');
        }
        setItem(clave, valor);
      };
      expect(recuperar(copia)).toBe(false);
      localStorage.setItem = setItem;
      expect(loDeLosNinos()).toEqual(ninos);
      expect(loDeAntes()).toEqual(antes);
    }
    expect(recuperar(copia)).toBe(true);
  });
});

describe('avisar de lo que se perdería', () => {
  it('desde diez días de juego sin copia, contando el niño que más lleve', () => {
    jugar(1, 9);
    expect(diasSinCopia()).toBeNull();
    jugar(1, 10);
    expect(diasSinCopia()).toBe(10);
    anadirNino('nube');
    elegirNino(2);
    jugar(1, 12);
    expect(diasSinCopia()).toBe(12);
  });

  it('después de una copia se cuenta desde ella, y quien se añade luego, desde cero', () => {
    jugar(1, 30);
    apuntarCopia();
    expect(diasSinCopia()).toBeNull();
    expect(ultimaCopia()).toEqual({ hecha: new Date().toISOString(), dias: { 1: 30 } });
    jugar(1, 41);
    expect(diasSinCopia()).toBe(11);
  });

  it('lo que viene de una copia ya está en una copia; al volver a lo de antes, vuelve a faltar', () => {
    jugar(1, 40);
    const texto = escribirCopia();
    guardado.clear();
    recuperar(leida(texto));
    expect(diasSinCopia()).toBeNull();

    guardado.clear();
    jugar(1, 15);
    recuperar(leida(texto));
    recuperar(loDeAntes()!);
    expect(ultimaCopia()).toBeNull();
    expect(diasSinCopia()).toBe(15);
  });

  it('antes de cambiarlo dice si aquí hay partidas que la copia no tiene', () => {
    dosHermanos();
    const copia = leida();
    expect(hayPartidasDespues(copia, sacarTodo())).toBe(false);

    jugar(4, 10);
    expect(hayPartidasDespues(copia, sacarTodo())).toBe(true); // Más días.
    jugar(4, 9, '2026-12-29');
    expect(hayPartidasDespues(copia, sacarTodo())).toBe(true); // Los mismos, pero otro día.

    recuperar(copia);
    quitarNino(2);
    expect(hayPartidasDespues(copia, sacarTodo())).toBe(false); // La copia tiene de más, no de menos.
    anadirNino('nube');
    elegirNino(3);
    jugar(1, 1);
    expect(hayPartidasDespues(copia, sacarTodo())).toBe(true); // Uno que no está en ella.
  });
});

it('distingue no tener nada de no haber terminado ninguna partida', () => {
  guardarReservaFugaz(3, [{ numeros: [1, 2, 3], suma: 6 }]);
  expect([nadaGuardado(), nadieHaTerminado()]).toEqual([true, true]);
  guardarProgreso('Dobles', { nivel: 1, recientes: [] });
  expect([nadaGuardado(), nadieHaTerminado()]).toEqual([false, true]);
  jugar(1, 1);
  expect([nadaGuardado(), nadieHaTerminado()]).toEqual([false, false]);
});

it('con el almacenamiento bloqueado no hay copia, y nada falla', () => {
  const bloqueado = () => {
    throw new DOMException('bloqueado', 'SecurityError');
  };
  vi.stubGlobal('localStorage', {
    getItem: bloqueado,
    setItem: bloqueado,
    removeItem: bloqueado,
    key: bloqueado,
    get length() {
      return bloqueado();
    },
  });
  expect([nadaGuardado(), diasSinCopia(), ultimaCopia(), loDeAntes()]).toEqual([true, null, null, null]);
  expect(() => apuntarCopia()).not.toThrow();
  expect(recuperar({ hecha: '2026-12-28T17:05:00Z', ninos: [{ id: 1, dibujo: 'bip', datos: {} }] })).toBe(false);
});
