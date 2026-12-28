import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Problema } from '../api/contratos';
import { anotarReto, anotarRondaFugaz, leerDiario } from './diarioLocal';
import {
  anadirNino,
  apuntarSalida,
  cambiarDibujo,
  DIBUJOS,
  elegirNino,
  hayQuePreguntar,
  leerNinos,
  mirando,
  olvidarQuien,
  PAUSA_MS,
  quienJuega,
  quitarNino,
} from './ninosLocal';
import {
  guardarConfigFugaz,
  guardarDominio,
  guardarProgreso,
  guardarRango,
  leerConfigFugaz,
  leerDominio,
  leerProgreso,
  leerRango,
} from './progresoLocal';
import { SIN_RECOMPENSAS } from './recompensas';
import { guardarRecompensas, leerRecompensas } from './recompensasLocal';
import { guardarReserva, guardarReservaFugaz, guardarReservaMision, leerReserva, leerReservaFugaz, leerReservaMision } from './reservaLocal';

const LISTA = 'calculo-mental:ninos';
const SESION = 'calculo-mental:quien';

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
let sesion: Map<string, string>;

beforeEach(() => {
  const [local, deSesion] = [almacenDePrueba(), almacenDePrueba()];
  guardado = local.guardado;
  sesion = deSesion.guardado;
  vi.stubGlobal('localStorage', local);
  vi.stubGlobal('sessionStorage', deSesion);
  elegirNino(1);
  sesion.clear();
});

afterEach(() => vi.unstubAllGlobals());

const problema: Problema = {
  a: 8,
  operador: 'Suma',
  b: 5,
  resultado: 13,
  incognita: 'Resultado',
  nivel: 3,
  enunciado: '8 + 5 = ?',
  respuestaCorrecta: 13,
};

/** Una muestra de todo lo que la app guarda de un niño. */
function jugar() {
  guardarProgreso('Dobles', { nivel: 3, recientes: [{ nivel: 3, correcto: true, tiempoMs: 900 }] });
  guardarDominio([{ habilidad: 'dobles-hasta-5', probabilidad: 0.9, respuestas: 4, practicadaEn: '2026-12-28T17:00:00Z' }]);
  guardarRango('SumasHasta', 100);
  guardarConfigFugaz({ cantidad: 5, velocidad: 'jupiter' });
  guardarRecompensas({ ...SIN_RECOMPENSAS, dias: { total: 3, ultimo: '2026-12-28' } });
  anotarReto({ problema: { ...problema, reto: 'SumasHasta20' }, correcta: false, respondidoEn: '2026-12-28T17:00:00Z' } as Parameters<typeof anotarReto>[0]);
  anotarRondaFugaz(true);
  guardarReserva('Dobles', { problemas: [problema], apoyo: 'Abstracto' });
  guardarReservaMision({ dia: '2026-12-28', respuestas: 5, ejercicios: Array(10).fill({ reto: 'Dobles', apoyo: 'Abstracto', problema }) });
  guardarReservaFugaz(3, Array(5).fill({ numeros: [1, 1, 1], suma: 3 }));
}

const todo = () => ({
  progreso: leerProgreso('Dobles'),
  dominio: leerDominio(),
  rango: leerRango('SumasHasta'),
  fugaz: leerConfigFugaz(),
  recompensas: leerRecompensas(),
  diario: leerDiario(),
  reserva: leerReserva('Dobles'),
  mision: leerReservaMision(),
  reservaFugaz: leerReservaFugaz(3),
});

describe('la lista', () => {
  it('sin nada guardado hay un niño, el que ya jugaba, y no hace falta escribir nada', () => {
    expect(leerNinos()).toEqual([{ id: 1, dibujo: 'bip' }]);
    expect(guardado.size).toBe(0);
  });

  it('se añaden hasta que se acaban los dibujos, y no se repite ninguno', () => {
    DIBUJOS.forEach(anadirNino);
    DIBUJOS.forEach(anadirNino);
    expect(leerNinos().map((n) => n.dibujo)).toEqual(DIBUJOS);
    expect(new Set(leerNinos().map((n) => n.id)).size).toBe(DIBUJOS.length);
  });

  it('cambia el dibujo, pero no por el de otro', () => {
    anadirNino('nube');
    cambiarDibujo(1, 'zum');
    cambiarDibujo(2, 'zum');
    expect(leerNinos()).toEqual([
      { id: 1, dibujo: 'zum' },
      { id: 2, dibujo: 'nube' },
    ]);
  });

  it('si está rota, juega el de siempre', () => {
    for (const rota of ['{rota', '3', 'null', '[]', '{}', '{"ninos":[]}', '{"ninos":[null,{"id":0},{"dibujo":"zum"}]}']) {
      guardado.set(LISTA, rota);
      expect(leerNinos()).toEqual([{ id: 1, dibujo: 'bip' }]);
    }
  });

  it('un dibujo que no conoce se cambia por uno libre: el niño no desaparece', () => {
    guardado.set(LISTA, JSON.stringify({ siguiente: 4, ninos: [{ id: 2, dibujo: 'dragon' }, { id: 2, dibujo: 'zum' }, { id: 3, dibujo: 'bip' }] }));
    expect(leerNinos()).toEqual([
      { id: 2, dibujo: 'chispa' },
      { id: 3, dibujo: 'bip' },
    ]);
  });
});

describe('lo de cada uno', () => {
  it('el primero usa las claves de siempre, y añadir a otro no las toca', () => {
    jugar();
    const antes = new Map(guardado);
    expect([...antes.keys()]).toContain('calculo-mental:progreso:Dobles');

    anadirNino('chispa');
    guardado.delete(LISTA);
    expect(guardado).toEqual(antes);
  });

  it('nada de lo que guarda la app pasa de un niño a otro', () => {
    const vacio = todo();
    jugar();
    const delPrimero = todo();
    for (const parte of Object.keys(vacio) as (keyof typeof vacio)[]) {
      expect(delPrimero[parte], parte).not.toEqual(vacio[parte]);
    }

    anadirNino('chispa');
    elegirNino(2);
    expect(todo()).toEqual(vacio);

    guardarProgreso('Dobles', { nivel: 1, recientes: [] });
    elegirNino(1);
    expect(todo()).toEqual(delPrimero);
  });

  it('se puede mirar lo de otro sin que cambie quién juega, aunque falle', () => {
    anadirNino('chispa');
    elegirNino(2);
    guardarProgreso('Dobles', { nivel: 2, recientes: [] });
    elegirNino(1);

    expect(mirando(2, () => leerProgreso('Dobles').nivel)).toBe(2);
    expect(() =>
      mirando(2, () => {
        throw new Error('roto');
      }),
    ).toThrow('roto');
    expect(quienJuega().id).toBe(1);
    expect(leerProgreso('Dobles').nivel).toBeNull();
  });
});

describe('quitar a uno', () => {
  it('borra todo lo suyo y nada de los demás, sea el primero o no', () => {
    anadirNino('chispa');
    anadirNino('zum');
    for (const id of [1, 2, 3]) {
      elegirNino(id);
      jugar();
    }
    const de = (raiz: RegExp) => [...guardado.keys()].filter((clave) => raiz.test(clave)).length;
    const [segundo, tercero] = [/:nino:2:/, /:nino:3:/];
    const cuantas = de(segundo);

    quitarNino(2);
    expect([de(segundo), de(tercero)]).toEqual([0, cuantas]);
    expect(guardado.has('calculo-mental:progreso:Dobles')).toBe(true);

    quitarNino(1);
    expect(guardado.size).toBe(cuantas + 1); // Lo del tercero y la lista.
    expect(leerNinos()).toEqual([{ id: 3, dibujo: 'zum' }]);
  });

  it('al último no, ni a uno que no está', () => {
    jugar();
    const antes = new Map(guardado);
    quitarNino(1);
    quitarNino(7);
    expect(guardado).toEqual(antes);
  });

  it('si era quien jugaba, pasa a jugar otro y se vuelve a preguntar', () => {
    anadirNino('chispa');
    anadirNino('zum');
    elegirNino(3);
    quitarNino(3);
    expect(quienJuega().id).toBe(1);
    expect(hayQuePreguntar()).toBe(true);
  });

  it('su número no se vuelve a usar: el siguiente empieza de cero de verdad', () => {
    anadirNino('chispa');
    quitarNino(2);
    anadirNino('chispa');
    expect(leerNinos()[1]!.id).toBe(3);
  });
});

describe('cuándo se pregunta quién juega', () => {
  const AHORA = Date.parse('2026-12-28T17:00:00Z');

  it('con un solo niño, nunca', () => {
    expect(hayQuePreguntar(AHORA)).toBe(false);
  });

  it('con dos, hasta que alguien elige y tras diez minutos sin ver la app', () => {
    anadirNino('chispa');
    expect(hayQuePreguntar(AHORA)).toBe(true);

    elegirNino(2, AHORA);
    expect(hayQuePreguntar(AHORA)).toBe(false);

    // Lleva una hora jugando, sale un momento y vuelve.
    const sale = AHORA + 3_600_000;
    apuntarSalida(sale);
    expect(hayQuePreguntar(sale + PAUSA_MS)).toBe(false);
    expect(hayQuePreguntar(sale + PAUSA_MS + 1)).toBe(true);
  });

  it('también si el reloj ha vuelto atrás', () => {
    anadirNino('chispa');
    elegirNino(2, AHORA);
    expect(hayQuePreguntar(0)).toBe(true);
  });

  it('mientras se pregunta no vale el que jugaba antes, aunque la app se recargue', () => {
    anadirNino('chispa');
    elegirNino(2, AHORA);
    olvidarQuien();
    apuntarSalida(AHORA);
    expect(hayQuePreguntar(AHORA)).toBe(true);
  });

  it('una sesión rota o de un niño que ya no está no cuenta', () => {
    anadirNino('chispa');
    for (const rota of ['{rota', 'null', '{}', '{"id":2}', `{"id":9,"vistaEn":${AHORA}}`]) {
      sesion.set(SESION, rota);
      expect(hayQuePreguntar(AHORA)).toBe(true);
    }
  });

  it('al recargarse la app sigue el mismo', async () => {
    anadirNino('chispa');
    elegirNino(2);
    vi.resetModules();
    const recargado = await import('./ninosLocal');
    expect(recargado.quienJuega()).toEqual({ id: 2, dibujo: 'chispa' });
    expect(recargado.hayQuePreguntar()).toBe(false);
  });

  it('si el primero ya no está, la app se abre con el que queda', async () => {
    anadirNino('chispa');
    quitarNino(1);
    sesion.clear();
    vi.resetModules();
    const recargado = await import('./ninosLocal');
    expect(recargado.quienJuega().id).toBe(2);
    recargado.almacen.setItem('dominio', '[]');
    expect(guardado.has('calculo-mental:nino:2:dominio')).toBe(true);
  });
});

it('sin almacenamiento juega uno, y nada falla', () => {
  vi.unstubAllGlobals();
  const bloqueado = () => {
    throw new Error('bloqueado');
  };
  vi.stubGlobal('localStorage', { getItem: bloqueado, setItem: bloqueado, removeItem: bloqueado });
  vi.stubGlobal('sessionStorage', { getItem: bloqueado, setItem: bloqueado, removeItem: bloqueado });

  anadirNino('zum');
  elegirNino(1);
  olvidarQuien();
  apuntarSalida();
  expect(leerNinos()).toHaveLength(1);
  expect(hayQuePreguntar()).toBe(false);
  expect(leerProgreso('Dobles').nivel).toBeNull();
});
