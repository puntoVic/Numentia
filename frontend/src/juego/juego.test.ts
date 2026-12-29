import { describe, expect, it } from 'vitest';
import type { DominioHabilidad, EjercicioMision, Problema, RespuestaLote } from '../api/contratos';
import {
  cantidadAPedir,
  estadoInicial,
  type EstadoJuego,
  mismoProblema,
  partidaTerminada,
  pausaAntesDeSeguir,
  PROBLEMAS_POR_PARTIDA,
  reducir,
  resumir,
  solicitudParaMotor,
  TIEMPO_MAXIMO_RESPUESTA_MS,
  vistosParaMotor,
} from './juego';

const AHORA = '2026-12-23T17:00:00.000Z';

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
  apoyo: 'Completo',
  dominio: [],
});

const habilidad = (nombre: string, probabilidad: number): DominioHabilidad => ({
  habilidad: nombre,
  probabilidad,
  respuestas: 4,
  practicadaEn: '2026-12-22T17:00:00+00:00',
});

const recibir = (estado: EstadoJuego, recibido: RespuestaLote, contadas = 0): EstadoJuego =>
  reducir(estado, { tipo: 'loteRecibido', lote: recibido, contadas });

const conProblemas = (...problemas: Problema[]): EstadoJuego => recibir(estadoInicial('SumasHasta10', 1), lote(problemas));

/** Teclea la respuesta, comprueba y pasa al siguiente problema. */
const responder = (estado: EstadoJuego, valor: number, tiempoMs = 2000): EstadoJuego => {
  let e = estado;
  for (const c of String(valor)) {
    e = reducir(e, { tipo: 'teclear', digito: Number(c) });
  }
  e = reducir(e, { tipo: 'comprobar', tiempoMs, respondidoEn: AHORA });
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
    let e = recibir(estadoInicial('SumasHasta1000', 1), lote([problema(950, 50)]));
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
    e = reducir(e, { tipo: 'comprobar', tiempoMs: 1500, respondidoEn: AHORA });
    expect(reducir(e, { tipo: 'teclear', digito: 1 })).toBe(e);
    expect(reducir(e, { tipo: 'borrar' })).toBe(e);
  });

  it('no comprueba una respuesta vacía', () => {
    const e = conProblemas(problema(3, 4));
    expect(reducir(e, { tipo: 'comprobar', tiempoMs: 900, respondidoEn: AHORA })).toBe(e);
  });
});

describe('comprobar y avanzar', () => {
  it('se puede responder de un toque, una sola vez y sin teclear', () => {
    const e = conProblemas(problema(5, 3));
    const respondido = reducir(e, { tipo: 'responder', dada: 8, tiempoMs: 0, respondidoEn: AHORA });

    expect(respondido.feedback).toBe('acierto');
    expect(respondido.sinContar).toEqual([{ nivel: respondido.cola[0]!.nivel, correcto: true, tiempoMs: 0, respondidoEn: AHORA }]);
    expect(reducir(respondido, { tipo: 'responder', dada: 7, tiempoMs: 100, respondidoEn: AHORA })).toBe(respondido);
  });

  it('marca el acierto y guarda el tiempo', () => {
    let e = conProblemas(problema(3, 4), problema(2, 2));
    e = reducir(e, { tipo: 'teclear', digito: 7 });
    e = reducir(e, { tipo: 'comprobar', tiempoMs: 1834.6, respondidoEn: AHORA });

    expect(e.feedback).toBe('acierto');
    expect(e.respuestas).toMatchObject([{ problema: problema(3, 4), dada: 7, correcta: true, tiempoMs: 1835 }]);

    e = reducir(e, { tipo: 'siguiente' });
    expect(e.cola).toMatchObject([problema(2, 2)]);
    expect(e.entrada).toBe('');
    expect(e.feedback).toBe('ninguno');
  });

  it('marca el fallo', () => {
    let e = conProblemas(problema(3, 4));
    e = reducir(e, { tipo: 'teclear', digito: 8 });
    e = reducir(e, { tipo: 'comprobar', tiempoMs: 3000, respondidoEn: AHORA });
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

  it.each(['Balanza', 'Duelo', 'Maquina'] as const)('en %s la pausa es más larga: hay algo que mirar', (reto) => {
    expect(pausaAntesDeSeguir('acierto', reto)).toBeGreaterThan(pausaAntesDeSeguir('acierto', 'Dobles')!);
    expect(pausaAntesDeSeguir('fallo', reto)).toBeNull();
  });

  it('tras un fallo, «Seguir» pasa al siguiente problema', () => {
    let e = conProblemas(problema(2, 3), problema(4, 4));
    e = reducir(e, { tipo: 'teclear', digito: 9 });
    e = reducir(e, { tipo: 'comprobar', tiempoMs: 1500, respondidoEn: AHORA });
    e = reducir(e, { tipo: 'siguiente' });

    expect(e.feedback).toBe('ninguno');
    expect(e.cola[0]).toMatchObject(problema(4, 4));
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
        e = recibir(e, lote(Array.from({ length: cantidad }, () => problema(1, 2))));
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
    const e = recibir(estadoInicial('Dobles', 2), lote([problema(3, 3, 3)], 3, 'Sube'));
    expect(e.nivel).toBe(3);
    expect(e.celebrarNivel).toBe(3);
    expect(reducir(e, { tipo: 'ocultarCelebracion' }).celebrarNivel).toBeNull();
  });

  it('cada problema conserva el dibujo de su lote', () => {
    const e = recibir(conProblemas(problema(1, 2)), { ...lote([problema(3, 4)]), apoyo: 'Semitransparente' });

    expect(e.cola.map((p) => p.apoyo)).toEqual(['Completo', 'Semitransparente']);
  });
});

describe('reserva de la tablet', () => {
  const guardados = Array.from({ length: PROBLEMAS_POR_PARTIDA }, (_, i): EjercicioMision => ({
    reto: 'SumasHasta10',
    apoyo: 'Abstracto',
    problema: problema(1, i),
  }));
  const conReserva = () => estadoInicial('SumasHasta10', 1, [], [], guardados);
  const enunciados = (estado: EstadoJuego) => estado.cola.map((p) => p.enunciado);

  it('se empieza a jugar sin esperar, y el lote se pide igual que sin ella', () => {
    const e = conReserva();

    expect(e.cola[0]?.enunciado).toBe('1 + 0 = ?');
    expect(cantidadAPedir(e)).toBe(cantidadAPedir(estadoInicial('SumasHasta10', 1)));
    expect(solicitudParaMotor(e).evitar).toEqual([{ a: 1, operador: 'Suma', b: 0, incognita: 'Resultado' }]);
  });

  it('el lote ocupa su sitio al llegar, sin quitar el problema que está en pantalla ni lo tecleado', () => {
    const antes = reducir(responder(reducir(conReserva(), { tipo: 'pedirLote' }), 1), { tipo: 'teclear', digito: 2 });
    const e = recibir(antes, lote([problema(5, 2), problema(5, 3)], 2));

    expect(enunciados(e)).toEqual(['1 + 1 = ?', '5 + 2 = ?', '5 + 3 = ?']);
    expect(e.cola[0]).toBe(antes.cola[0]); // El mismo objeto: si cambiara, el cronómetro volvería a empezar.
    expect(e.entrada).toBe('2');
    expect(vistosParaMotor(e)).toHaveLength(4);
  });

  it('las respuestas dadas mientras llegaba el lote siguen sin contar', () => {
    const e = recibir(responder(reducir(conReserva(), { tipo: 'pedirLote' }), 1), lote([problema(5, 2)]));

    expect(e.sinContar).toHaveLength(1);
  });

  it('no repite dos veces seguidas un problema que el motor no sabía que había salido', () => {
    const e = recibir(responder(reducir(conReserva(), { tipo: 'pedirLote' }), 1), lote([problema(1, 1), problema(5, 3)]));

    expect(enunciados(e)).toEqual(['1 + 1 = ?', '5 + 3 = ?', '1 + 1 = ?']);
  });

  it('dos problemas que solo cambian en el otro lado son distintos', () => {
    const conOtroLado = (a: number, b: number): Problema => ({ ...problema(10, 3), incognita: 'SegundoTermino', otroLado: { a, operador: 'Suma', b } });
    const e = recibir(estadoInicial('Balanza', 3), lote([conOtroLado(8, 5), conOtroLado(9, 4)]));

    expect(mismoProblema(e.cola[0]!, conOtroLado(8, 5))).toBe(true);
    expect(mismoProblema(e.cola[0]!, e.cola[1]!)).toBe(false);
    expect(mismoProblema(e.cola[0]!, { ...problema(10, 3), incognita: 'SegundoTermino' })).toBe(false);
    expect(vistosParaMotor(e).map((p) => p.otroLado)).toEqual([conOtroLado(8, 5).otroLado, conOtroLado(9, 4).otroLado]);
  });

  it('sin servidor se puede terminar la partida entera', () => {
    let e = reducir(reducir(conReserva(), { tipo: 'pedirLote' }), { tipo: 'errorLote' });
    for (let i = 0; i < PROBLEMAS_POR_PARTIDA; i++) {
      expect(cantidadAPedir(e)).toBe(0);
      e = responder(e, 1 + i);
    }

    expect(partidaTerminada(e)).toBe(true);
    expect(e.sinContar).toHaveLength(PROBLEMAS_POR_PARTIDA);
  });
});

describe('dominio', () => {
  const pendiente = { nivel: 1, correcto: false, tiempoMs: 4000 };

  it('manda lo que quedó sin contar de otra partida y las respuestas nuevas, en orden', () => {
    let e = recibir(estadoInicial('Dobles', 1, [pendiente]), lote([problema(2, 2)]));
    e = responder(e, 4, 1200);

    expect(solicitudParaMotor(e).recientes).toEqual([pendiente, { nivel: 1, correcto: true, tiempoMs: 1200, respondidoEn: AHORA }]);
  });

  it('una respuesta dada mientras llegaba el lote sigue sin contar, y las demás no se repiten', () => {
    let e = conProblemas(problema(1, 1), problema(1, 2), problema(1, 3));
    e = responder(e, 2, 1000);
    const { recientes } = solicitudParaMotor(e);
    e = responder(reducir(e, { tipo: 'pedirLote' }), 3, 2000);
    e = recibir(e, lote([problema(5, 5)]), recientes.length);

    expect(solicitudParaMotor(e).recientes).toEqual([{ nivel: 1, correcto: true, tiempoMs: 2000, respondidoEn: AHORA }]);
  });

  it('si la solicitud se pierde, la siguiente lleva las mismas respuestas', () => {
    const e = responder(conProblemas(problema(1, 1), problema(1, 2)), 2);
    const tras = reducir(reducir(e, { tipo: 'pedirLote' }), { tipo: 'errorLote' });

    expect(solicitudParaMotor(tras).recientes).toEqual(solicitudParaMotor(e).recientes);
  });

  it('sustituye las habilidades que cambian y conserva las de otros retos', () => {
    const inicio = estadoInicial('Dobles', 1, [], [habilidad('dobles-hasta-5', 0.3), habilidad('suma-10-directa', 0.9)]);
    const e = recibir(inicio, { ...lote([]), dominio: [habilidad('dobles-hasta-5', 0.6)] });

    expect(solicitudParaMotor(e).dominio).toEqual([habilidad('suma-10-directa', 0.9), habilidad('dobles-hasta-5', 0.6)]);
  });

  it('la primera vez no manda nivel: lo elige el motor', () => {
    const inicio = estadoInicial('SumasHasta100', null);

    expect(solicitudParaMotor(inicio).nivel).toBeNull();
    expect(recibir(inicio, lote([problema(60, 20, 3)], 3)).nivel).toBe(3);
  });

  it('recorta el tiempo de un ejercicio que se dejó a medias', () => {
    const e = responder(conProblemas(problema(1, 1)), 2, 45 * 60_000);

    expect(e.sinContar[0]?.tiempoMs).toBe(TIEMPO_MAXIMO_RESPUESTA_MS);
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
    e = reducir(e, { tipo: 'comprobar', tiempoMs: 1000, respondidoEn: AHORA });

    expect(vistosParaMotor(e).map((p) => `${p.a}+${p.b}`)).toEqual(['1+2', '3+4', '5+1']);
  });
});
