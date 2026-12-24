import { describe, expect, it } from 'vitest';
import type { EjercicioMision, Mision, TipoReto } from '../api/contratos';
import { type EstadoPartida, estadoInicialPartida, partidaTerminada } from './juego';
import { hayQuePedirMision, reducirMision } from './mision';

const AHORA = '2026-12-23T17:00:00.000Z';

const ejercicio = (reto: TipoReto, a: number, b: number): EjercicioMision => ({
  reto,
  apoyo: 'Abstracto',
  problema: { a, operador: 'Suma', b, resultado: a + b, incognita: 'Resultado', nivel: 2, enunciado: `${a} + ${b} = ?`, respuestaCorrecta: a + b },
});

const recibir = (...ejercicios: EjercicioMision[]): EstadoPartida =>
  reducirMision(reducirMision(estadoInicialPartida(), { tipo: 'pedirLote' }), { tipo: 'misionRecibida', mision: { ejercicios } satisfies Mision });

const teclear = (estado: EstadoPartida, valor: string): EstadoPartida =>
  [...valor].reduce((e, c) => reducirMision(e, { tipo: 'teclear', digito: Number(c) }), estado);

const responder = (estado: EstadoPartida, valor: number): EstadoPartida =>
  reducirMision(reducirMision(teclear(estado, String(valor)), { tipo: 'comprobar', tiempoMs: 1000, respondidoEn: AHORA }), { tipo: 'siguiente' });

describe('misión de hoy', () => {
  it('cada ejercicio deja teclear las cifras de su reto', () => {
    const e = recibir(ejercicio('Dobles', 4, 4), ejercicio('SumasHasta1000', 620, 50));

    expect(teclear(e, '1234').entrada).toBe('12');
    expect(teclear(responder(e, 8), '12345').entrada).toBe('1234');
  });

  it('recuerda de qué reto es cada respuesta', () => {
    const e = responder(responder(recibir(ejercicio('Dobles', 4, 4), ejercicio('SumasHasta20', 9, 6)), 8), 14);

    expect(e.respuestas.map((r) => [r.problema.reto, r.correcta])).toEqual([['Dobles', true], ['SumasHasta20', false]]);
  });

  it('termina a los diez ejercicios', () => {
    let e = recibir(...Array.from({ length: 10 }, () => ejercicio('Dobles', 1, 1)));
    for (let i = 0; i < 9; i++) {
      e = responder(e, 2);
    }
    expect(partidaTerminada(e)).toBe(false);
    expect(partidaTerminada(responder(e, 2))).toBe(true);
  });

  it('se pide al empezar y al reintentar, y no otra vez con la misión en marcha o terminada', () => {
    const inicio = estadoInicialPartida();
    const conError = reducirMision(reducirMision(inicio, { tipo: 'pedirLote' }), { tipo: 'errorLote' });
    const jugando = recibir(ejercicio('Dobles', 1, 1));

    expect(hayQuePedirMision(inicio)).toBe(true);
    expect(hayQuePedirMision(reducirMision(inicio, { tipo: 'pedirLote' }))).toBe(false);
    expect(hayQuePedirMision(conError)).toBe(false);
    expect(hayQuePedirMision(reducirMision(conError, { tipo: 'reintentar' }))).toBe(true);
    expect(hayQuePedirMision(jugando)).toBe(false);
    expect(hayQuePedirMision(responder(jugando, 2))).toBe(false);
  });
});
