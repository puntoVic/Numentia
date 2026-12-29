import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Problema, ResultadoReciente, SolicitudLote, SolicitudMision, SolicitudPartidaFugaz } from '../api/contratos';
import { anotarRespuesta } from '../progreso/misionLocal';
import { anadirNino, elegirNino, ponerTodo } from '../progreso/ninosLocal';
import { guardarProgreso, leerDominio, leerProgreso } from '../progreso/progresoLocal';
import { borrarReservaFugaz, gastarDeReserva, leerReserva, leerReservaFugaz, leerReservaMision } from '../progreso/reservaLocal';
import { reponerReservas } from './reponer';

const pedirLote = vi.hoisted(() => vi.fn());
const pedirMision = vi.hoisted(() => vi.fn());
const pedirPartidaFugaz = vi.hoisted(() => vi.fn());
vi.mock('../api/motor', () => ({ pedirLote, pedirMision, pedirPartidaFugaz }));

const problema = (n: number): Problema => ({
  a: n,
  operador: 'Suma',
  b: n,
  resultado: 2 * n,
  incognita: 'Resultado',
  nivel: 1,
  enunciado: `${n} + ${n} = ?`,
  respuestaCorrecta: 2 * n,
});

const respuesta: ResultadoReciente = { nivel: 1, correcto: true, tiempoMs: 900, respondidoEn: '2026-12-24T17:00:00.000Z' };

const DEL_MENU = ['AmigosDel10', 'Dobles', 'SumasHasta10', 'RestasHasta10', 'PuntosRelampago', 'Balanza', 'Duelo', 'Maquina'];
const retosPedidos = () => pedirLote.mock.calls.map(([s]) => (s as SolicitudLote).reto);

beforeEach(() => {
  const guardado = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    get length() {
      return guardado.size;
    },
    key: (i: number) => [...guardado.keys()][i] ?? null,
    getItem: (clave: string) => guardado.get(clave) ?? null,
    setItem: (clave: string, valor: string) => guardado.set(clave, valor),
    removeItem: (clave: string) => guardado.delete(clave),
  });
  vi.useFakeTimers({ now: new Date('2026-12-24T12:00:00') });

  pedirLote.mockImplementation(async ({ cantidad }: SolicitudLote) => ({
    nivel: 4,
    cambio: 'Sube',
    apoyo: 'Abstracto',
    problemas: Array.from({ length: cantidad }, (_, i) => problema(i)),
    dominio: [{ habilidad: 'dobles-hasta-5', probabilidad: 0.9, respuestas: 1, practicadaEn: '2026-12-24T17:00:00Z' }],
  }));
  pedirMision.mockImplementation(async (_: SolicitudMision) => ({
    ejercicios: Array.from({ length: 10 }, (__, i) => ({ reto: 'Dobles', apoyo: 'Abstracto', problema: problema(i) })),
  }));
  pedirPartidaFugaz.mockImplementation(async ({ cantidad, rondas }: SolicitudPartidaFugaz) => ({
    rondas: Array.from({ length: rondas }, () => ({ numeros: Array<number>(cantidad).fill(1), suma: cantidad })),
  }));
});

afterEach(() => {
  elegirNino(1);
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe('reponer la reserva', () => {
  it('a quien empieza le prepara los retos del menú y «Números fugaces», pero todavía no la misión', async () => {
    await reponerReservas();

    expect(retosPedidos()).toEqual(DEL_MENU);
    expect(leerReserva('Dobles')).toHaveLength(10);
    expect(leerReservaFugaz(3)).toHaveLength(5);
    expect(pedirMision).not.toHaveBeenCalled();
  });

  it('también los otros rangos que ya ha jugado', async () => {
    guardarProgreso('SumasHasta100', { nivel: 2, recientes: [] });
    await reponerReservas();

    expect(retosPedidos()).toContain('SumasHasta100');
    expect(retosPedidos()).not.toContain('SumasHasta200');
  });

  it('solo consulta: ni el nivel, ni el dominio, ni las respuestas sin contar cambian', async () => {
    guardarProgreso('Dobles', { nivel: 3, recientes: [respuesta] });
    await reponerReservas();

    expect(pedirLote).toHaveBeenCalledWith(expect.objectContaining({ reto: 'Dobles', nivel: 3, cantidad: 10, recientes: [respuesta] }));
    expect(leerProgreso('Dobles')).toEqual({ nivel: 3, recientes: [respuesta] });
    expect(leerDominio()).toEqual([]);
  });

  it('con todo preparado no pide nada; después, solo lo que se haya gastado', async () => {
    await reponerReservas();
    vi.clearAllMocks();
    await reponerReservas();
    expect(pedirLote).not.toHaveBeenCalled();
    expect(pedirPartidaFugaz).not.toHaveBeenCalled();

    gastarDeReserva('Dobles', problema(0));
    borrarReservaFugaz(3);
    await reponerReservas();
    expect(retosPedidos()).toEqual(['Dobles']);
    expect(pedirPartidaFugaz).toHaveBeenCalledTimes(1);
  });

  it('prepara otra misión si ha jugado desde la última o si es otro día', async () => {
    guardarProgreso('Dobles', { nivel: 1, recientes: [respuesta] });
    guardarProgreso('AmigosDel10', { nivel: 1, recientes: [respuesta] });
    await reponerReservas();
    await reponerReservas();
    expect(pedirMision).toHaveBeenCalledTimes(1);
    expect(leerReservaMision()).toMatchObject({ dia: '2026-12-24', respuestas: 2 });

    anotarRespuesta('Dobles', respuesta);
    await reponerReservas();
    expect(pedirMision).toHaveBeenCalledTimes(2);

    vi.setSystemTime(new Date('2026-12-25T08:00:00'));
    await reponerReservas();
    expect(pedirMision).toHaveBeenCalledTimes(3);
  });

  it('si el servidor no responde se deja para la próxima vez, y entonces se completa', async () => {
    pedirLote.mockRejectedValueOnce(new Error('dormido'));
    await reponerReservas();
    expect(pedirLote).toHaveBeenCalledTimes(1);

    await reponerReservas();
    expect(leerReserva('AmigosDel10')).toHaveLength(10);
  });

  it('dos avisos a la vez no piden lo mismo dos veces', async () => {
    const primera = reponerReservas();
    void reponerReservas();
    await primera;
    expect(retosPedidos()).toEqual(DEL_MENU);
  });

  it('lo que se gasta mientras se está reponiendo también se repone', async () => {
    pedirPartidaFugaz.mockImplementationOnce(async () => {
      gastarDeReserva('Dobles', problema(0)); // Ha jugado mientras el servidor contestaba.
      void reponerReservas();
      return { rondas: Array.from({ length: 5 }, () => ({ numeros: [1, 1, 1], suma: 3 })) };
    });
    await reponerReservas();

    expect(retosPedidos()).toEqual([...DEL_MENU, 'Dobles']);
    expect(leerReserva('Dobles')).toHaveLength(10);
  });

  it('si cambia quién juega mientras llega, no se le guarda al otro: cada uno acaba con lo de su nivel', async () => {
    guardarProgreso('Dobles', { nivel: 5, recientes: [] });
    anadirNino('chispa');
    pedirLote.mockImplementation(async ({ reto, nivel, cantidad }: SolicitudLote) => {
      if (reto === 'Dobles' && nivel === 5) {
        elegirNino(2); // El primero le pasa la tablet a su hermana justo ahora.
        void reponerReservas();
      }
      return { nivel: 1, apoyo: 'Abstracto', problemas: Array.from({ length: cantidad }, (_, i) => ({ ...problema(i), nivel: nivel ?? 1 })), dominio: [] };
    });
    const niveles = () => [...new Set(leerReserva('Dobles').map((e) => e.problema.nivel))];

    await reponerReservas();
    expect(niveles()).toEqual([1]);
    expect(retosPedidos()).toEqual(['AmigosDel10', 'Dobles', ...DEL_MENU]);

    elegirNino(1);
    expect(leerReserva('AmigosDel10')).toHaveLength(10); // Lo que llegó antes del cambio sí es suyo.
    expect(leerReserva('Dobles')).toEqual([]);
  });

  it('si mientras llega se recupera una copia, tampoco: es el mismo niño, pero con otro nivel', async () => {
    guardarProgreso('Dobles', { nivel: 5, recientes: [] });
    pedirLote.mockImplementation(async ({ reto, nivel, cantidad }: SolicitudLote) => {
      if (reto === 'Dobles' && nivel === 5) {
        ponerTodo([{ id: 1, dibujo: 'bip', datos: { 'progreso:Dobles': '{"nivel":2,"recientes":[]}' } }]);
      }
      return { nivel: 1, apoyo: 'Abstracto', problemas: Array.from({ length: cantidad }, (_, i) => ({ ...problema(i), nivel: nivel ?? 1 })), dominio: [] };
    });

    await reponerReservas();
    expect([...new Set(leerReserva('Dobles').map((e) => e.problema.nivel))]).toEqual([2]);
    expect(leerReserva('AmigosDel10')).toHaveLength(10);
  });

  it('un motor que mandara menos ejercicios de los pedidos no la deja pidiendo sin parar', async () => {
    pedirLote.mockResolvedValue({ nivel: 1, cambio: 'SeMantiene', apoyo: 'Abstracto', problemas: [problema(1)], dominio: [] });
    await reponerReservas();
    expect(pedirLote).toHaveBeenCalledTimes(DEL_MENU.length);
  });
});
