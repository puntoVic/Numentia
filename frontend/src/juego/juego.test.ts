import { describe, expect, it } from 'vitest';
import type { Problema, RespuestaLote } from '../api/contratos';
import {
  cantidadAPedir,
  estadoInicial,
  type EstadoJuego,
  partidaTerminada,
  pausaAntesDeSeguir,
  PROBLEMAS_POR_PARTIDA,
  recientesParaMotor,
  reducir,
  resumir,
  vistosParaMotor,
} from './juego';

const problema = (a: number, b: number, nivel = 1): Problema => ({
  a,
  operador: 'Suma',
  b,
  resultado: a + b,
  incognita: 'Resultado',
  nivel,
  enunciado: `${a} + ${b} = ?`,
  respuestaCorrecta: a + b,
});

const lote = (problemas: Problema[], nivel = 1, cambio: RespuestaLote['cambio'] = 'SeMantiene'): RespuestaLote => ({
  nivel,
  cambio,
  problemas,
});

const conProblemas = (...problemas: Problema[]): EstadoJuego =>
  reducir(estadoInicial('SumasHasta10', 1), { tipo: 'loteRecibido', lote: lote(problemas) });

/** Teclea la respuesta, comprueba y pasa al siguiente problema. */
const responder = (estado: EstadoJuego, valor: number, tiempoMs = 2000): EstadoJuego => {
  let e = estado;
  for (const c of String(valor)) {
    e = reducir(e, { tipo: 'teclear', digito: Number(c) });
  }
  e = reducir(e, { tipo: 'comprobar', tiempoMs });
  return reducir(e, { tipo: 'siguiente' });
};

describe('teclado', () => {
  it('hasta 10 acumula dos cifras como máximo', () => {
    let e = conProblemas(problema(7, 5));
    for (const d of [1, 2, 3]) {
      e = reducir(e, { tipo: 'teclear', digito: d });
    }
    expect(e.entrada).toBe('12');
  });

  it('hasta 1000 deja teclear cuatro cifras', () => {
    let e = reducir(estadoInicial('SumasHasta1000', 1), { tipo: 'loteRecibido', lote: lote([problema(950, 50)]) });
    for (const d of [1, 0, 0, 0, 5]) {
      e = reducir(e, { tipo: 'teclear', digito: d });
    }
    expect(e.entrada).toBe('1000');
  });

  it('sustituye un cero inicial', () => {
    let e = conProblemas(problema(3, 4));
    e = reducir(e, { tipo: 'teclear', digito: 0 });
    e = reducir(e, { tipo: 'teclear', digito: 7 });
    expect(e.entrada).toBe('7');
  });

  it('no deja teclear mientras se muestra el resultado', () => {
    let e = conProblemas(problema(3, 4));
    e = reducir(e, { tipo: 'teclear', digito: 7 });
    e = reducir(e, { tipo: 'comprobar', tiempoMs: 1500 });
    expect(reducir(e, { tipo: 'teclear', digito: 1 })).toBe(e);
    expect(reducir(e, { tipo: 'borrar' })).toBe(e);
  });

  it('no comprueba una respuesta vacía', () => {
    const e = conProblemas(problema(3, 4));
    expect(reducir(e, { tipo: 'comprobar', tiempoMs: 900 })).toBe(e);
  });
});

describe('comprobar y avanzar', () => {
  it('marca el acierto y guarda el tiempo', () => {
    let e = conProblemas(problema(3, 4), problema(2, 2));
    e = reducir(e, { tipo: 'teclear', digito: 7 });
    e = reducir(e, { tipo: 'comprobar', tiempoMs: 1834.6 });

    expect(e.feedback).toBe('acierto');
    expect(e.respuestas).toEqual([{ problema: problema(3, 4), dada: 7, correcta: true, tiempoMs: 1835 }]);

    e = reducir(e, { tipo: 'siguiente' });
    expect(e.cola).toEqual([problema(2, 2)]);
    expect(e.entrada).toBe('');
    expect(e.feedback).toBe('ninguno');
  });

  it('marca el fallo', () => {
    let e = conProblemas(problema(3, 4));
    e = reducir(e, { tipo: 'teclear', digito: 8 });
    e = reducir(e, { tipo: 'comprobar', tiempoMs: 3000 });
    expect(e.feedback).toBe('fallo');
    expect(e.respuestas[0]?.correcta).toBe(false);
  });

  it('termina tras el último problema de la partida', () => {
    let e = conProblemas(...Array.from({ length: PROBLEMAS_POR_PARTIDA }, () => problema(1, 1)));
    for (let i = 0; i < PROBLEMAS_POR_PARTIDA - 1; i++) {
      e = responder(e, 2);
    }
    expect(partidaTerminada(e)).toBe(false);
    expect(partidaTerminada(responder(e, 2))).toBe(true);
  });
});

describe('avance tras responder', () => {
  it('tras un acierto sigue solo; tras un fallo espera a que el niño pulse «Seguir»', () => {
    expect(pausaAntesDeSeguir('acierto')).toBeGreaterThan(0);
    expect(pausaAntesDeSeguir('fallo')).toBeNull();
    expect(pausaAntesDeSeguir('ninguno')).toBeNull();
  });

  it('tras un fallo, «Seguir» pasa al siguiente problema', () => {
    let e = conProblemas(problema(2, 3), problema(4, 4));
    e = reducir(e, { tipo: 'teclear', digito: 9 });
    e = reducir(e, { tipo: 'comprobar', tiempoMs: 1500 });
    e = reducir(e, { tipo: 'siguiente' });

    expect(e.feedback).toBe('ninguno');
    expect(e.cola[0]).toEqual(problema(4, 4));
  });
});

describe('lotes del motor', () => {
  it('pide un lote al empezar y ninguno mientras espera la respuesta', () => {
    const inicio = estadoInicial('Dobles', 1);
    expect(cantidadAPedir(inicio)).toBe(4);
    expect(cantidadAPedir(reducir(inicio, { tipo: 'pedirLote' }))).toBe(0);
  });

  it('pide el siguiente lote cuando quedan dos problemas, sin pasarse de la partida', () => {
    const pedidos: number[] = [];
    let e = estadoInicial('SumasHasta10', 1);

    while (!partidaTerminada(e)) {
      const cantidad = cantidadAPedir(e);
      if (cantidad > 0) {
        pedidos.push(cantidad);
        e = reducir(e, { tipo: 'loteRecibido', lote: lote(Array.from({ length: cantidad }, () => problema(1, 2))) });
      }
      e = responder(e, 3);
    }

    // Tres peticiones: el motor puede reajustar el nivel dos veces dentro de la partida.
    expect(pedidos).toEqual([4, 4, 2]);
    expect(e.respuestas).toHaveLength(PROBLEMAS_POR_PARTIDA);
  });

  it('no reintenta solo tras un error de conexión', () => {
    const conError = reducir(reducir(estadoInicial('Dobles', 1), { tipo: 'pedirLote' }), { tipo: 'errorLote' });
    expect(cantidadAPedir(conError)).toBe(0);
    expect(cantidadAPedir(reducir(conError, { tipo: 'reintentar' }))).toBe(4);
  });

  it('celebra cuando el motor sube de nivel', () => {
    const e = reducir(estadoInicial('Dobles', 2), { tipo: 'loteRecibido', lote: lote([problema(3, 3, 3)], 3, 'Sube') });
    expect(e.nivel).toBe(3);
    expect(e.celebrarNivel).toBe(3);
    expect(reducir(e, { tipo: 'ocultarCelebracion' }).celebrarNivel).toBeNull();
  });

  it('envía el historial previo más las respuestas nuevas, hasta diez', () => {
    const previo = Array.from({ length: 9 }, () => ({ nivel: 1, correcto: false, tiempoMs: 4000 }));
    let e = reducir(estadoInicial('Dobles', 1, previo), { tipo: 'loteRecibido', lote: lote([problema(2, 2), problema(3, 3)]) });
    e = responder(e, 4, 1200);
    e = responder(e, 6, 1300);

    const recientes = recientesParaMotor(e);
    expect(recientes).toHaveLength(10);
    expect(recientes.at(-1)).toEqual({ nivel: 1, correcto: true, tiempoMs: 1300 });
  });
});

describe('resumen', () => {
  it.each([
    [10, 3],
    [9, 3],
    [8, 2],
    [7, 2],
    [6, 1],
    [0, 1],
  ])('con %i aciertos de 10 da %i estrellas', (aciertos, estrellas) => {
    const respuestas = Array.from({ length: 10 }, (_, i) => ({
      problema: problema(1, 1),
      dada: i < aciertos ? 2 : 3,
      correcta: i < aciertos,
      tiempoMs: 2000,
    }));
    expect(resumir(respuestas).estrellas).toBe(estrellas);
  });

  it('calcula la racha máxima y el tiempo medio', () => {
    let e = conProblemas(...Array.from({ length: 5 }, () => problema(1, 1)));
    for (const [valor, tiempo] of [[2, 1000], [2, 2000], [9, 3000], [2, 1000], [2, 3000]] as const) {
      e = responder(e, valor, tiempo);
    }
    const resumen = resumir(e.respuestas);
    expect(resumen).toMatchObject({ total: 5, aciertos: 4, rachaMaxima: 2, tiempoMedioMs: 2000 });
  });
});

describe('problemas a evitar', () => {
  it('envía lo respondido y lo que está en cola, en orden y sin duplicar el que se está corrigiendo', () => {
    let e = responder(conProblemas(problema(1, 2), problema(3, 4), problema(5, 1)), 3);
    e = reducir(e, { tipo: 'teclear', digito: 7 });
    e = reducir(e, { tipo: 'comprobar', tiempoMs: 1000 });

    expect(vistosParaMotor(e).map((p) => `${p.a}+${p.b}`)).toEqual(['1+2', '3+4', '5+1']);
  });
});
