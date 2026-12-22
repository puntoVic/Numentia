import { describe, expect, it } from 'vitest';
import type { SerieFugaz } from '../api/contratos';
import {
  type EstadoFugaz,
  estadoInicialFugaz,
  HUECOS,
  huecosAlAzar,
  infoVelocidad,
  numerosEnPantalla,
  partidaTerminadaFugaz,
  puedeComprobar,
  reducirFugaz,
  resumirFugaz,
  tiempoDeNumero,
  ultimoVisible,
  VELOCIDADES,
} from './fugaz';

const serie = (...numeros: number[]): SerieFugaz => ({ numeros, suma: numeros.reduce((a, b) => a + b, 0) });

const HUECOS_FIJOS = [0, 1, 2, 3, 4, 5, 0, 1, 2, 3];

const conPartida = (...series: SerieFugaz[]): EstadoFugaz =>
  reducirFugaz(estadoInicialFugaz(), { tipo: 'partidaRecibida', series });

const empezar = (estado: EstadoFugaz) => reducirFugaz(estado, { tipo: 'empezar', huecos: HUECOS_FIJOS });

const relevar = (estado: EstadoFugaz, indice = estado.visible) => reducirFugaz(estado, { tipo: 'relevo', indice });

const apagar = (estado: EstadoFugaz, indice = estado.visible) => reducirFugaz(estado, { tipo: 'numeroApagado', indice, tiempoMs: 4000 });

/** Avanza hasta que en pantalla solo queda el último número de la ronda. */
const hastaElUltimo = (estado: EstadoFugaz): EstadoFugaz => {
  let e = estado;
  while (!ultimoVisible(e)) {
    e = apagar(relevar(e), e.visible);
  }
  return e;
};

const teclear = (estado: EstadoFugaz, valor: number): EstadoFugaz =>
  [...String(valor)].reduce((e, c) => reducirFugaz(e, { tipo: 'teclear', digito: Number(c) }), estado);

describe('tiempos', () => {
  it('ofrece 4, 3 y 2 segundos, con 1 segundo de solape salvo en la opción de 2, que tiene medio', () => {
    expect(VELOCIDADES.map((v) => [v.duracionMs, v.solapeMs])).toEqual([
      [4000, 1000],
      [3000, 1000],
      [2000, 500],
    ]);
  });

  it('el siguiente número sale cuando al actual le queda solo el solape', () => {
    expect(VELOCIDADES.map((v) => tiempoDeNumero(v, false))).toEqual([
      { duracionMs: 4000, relevoMs: 3000 },
      { duracionMs: 3000, relevoMs: 2000 },
      { duracionMs: 2000, relevoMs: 1500 },
    ]);
  });

  it('el último número dura 2 segundos más y no tiene relevo', () => {
    expect(tiempoDeNumero(infoVelocidad('venus'), true)).toEqual({ duracionMs: 6000, relevoMs: null });
    expect(tiempoDeNumero(infoVelocidad('tierra'), true)).toEqual({ duracionMs: 5000, relevoMs: null });
    expect(tiempoDeNumero(infoVelocidad('jupiter'), true)).toEqual({ duracionMs: 4000, relevoMs: null });
  });
});

describe('una ronda', () => {
  it('espera a «¡Empezar!» y después cada número se ve un momento junto al siguiente', () => {
    let e = conPartida(serie(3, 5, 2));
    expect(e.fase).toBe('preparada');
    expect(numerosEnPantalla(e)).toEqual([]);
    expect(relevar(e, 0)).toBe(e);
    expect(apagar(e, 0)).toBe(e);

    e = empezar(e);
    expect(numerosEnPantalla(e)).toEqual([0]);

    e = relevar(e);
    expect(numerosEnPantalla(e)).toEqual([0, 1]);
    e = apagar(e, 0);
    expect(numerosEnPantalla(e)).toEqual([1]);

    e = relevar(e);
    expect(numerosEnPantalla(e)).toEqual([1, 2]);
    expect(ultimoVisible(e)).toBe(true);
    e = apagar(e, 1);
    expect(numerosEnPantalla(e)).toEqual([2]);
    expect(e.fase).toBe('mostrando');
  });

  it('ignora los avisos repetidos o atrasados: ningún número se salta ni vuelve', () => {
    const e = apagar(relevar(empezar(conPartida(serie(3, 5, 2, 4)))), 0);

    expect(relevar(e, 0)).toBe(e);
    expect(apagar(e, 0)).toBe(e);
    expect(numerosEnPantalla(e)).toEqual([1]);
  });

  it('si un número se apaga sin haber dado el relevo, sale el siguiente igualmente', () => {
    const e = apagar(empezar(conPartida(serie(3, 5, 2))), 0);

    expect(numerosEnPantalla(e)).toEqual([1]);
  });

  it('deja teclear desde el primer número, pero solo comprobar cuando ya ha salido el último', () => {
    let e = teclear(empezar(conPartida(serie(3, 5, 2))), 8);
    expect(e.entrada).toBe('8');
    expect(puedeComprobar(e)).toBe(false);
    expect(reducirFugaz(e, { tipo: 'comprobar', tiempoMs: 500 }).fase).toBe('mostrando');

    e = hastaElUltimo(e);
    expect(puedeComprobar(e)).toBe(true);
  });

  it('acierta con la suma correcta y falla con otra', () => {
    const listo = hastaElUltimo(empezar(conPartida(serie(3, 5, 2))));

    const acierto = reducirFugaz(teclear(listo, 10), { tipo: 'comprobar', tiempoMs: 1234.4 });
    expect(acierto.fase).toBe('resuelta');
    expect(acierto.jugadas).toEqual([{ serie: serie(3, 5, 2), dada: 10, desenlace: 'acierto', tiempoMs: 1234 }]);

    const fallo = reducirFugaz(teclear(listo, 9), { tipo: 'comprobar', tiempoMs: 900 });
    expect(fallo.jugadas[0]?.desenlace).toBe('fallo');
  });

  it('si se apaga el último número con la suma ya tecleada, cuenta como acierto', () => {
    const e = teclear(hastaElUltimo(empezar(conPartida(serie(4, 7)))), 11);

    const final = apagar(e);

    expect(final.jugadas[0]?.desenlace).toBe('acierto');
  });

  it('si se apaga el último número sin la suma, se acaba la ronda sin contarlo como fallo', () => {
    const sinNada = apagar(hastaElUltimo(empezar(conPartida(serie(4, 7)))));
    expect(sinNada.jugadas[0]).toMatchObject({ dada: null, desenlace: 'tiempo' });

    const aMedias = apagar(teclear(hastaElUltimo(empezar(conPartida(serie(4, 7)))), 4));
    expect(aMedias.jugadas[0]).toMatchObject({ dada: 4, desenlace: 'tiempo' });
  });

  it('ignora que se apague el número si ya había respondido', () => {
    const respondida = reducirFugaz(teclear(hastaElUltimo(empezar(conPartida(serie(4, 7)))), 11), { tipo: 'comprobar', tiempoMs: 700 });

    const despues = apagar(respondida, 1);

    expect(despues).toBe(respondida);
  });

  it('no deja teclear ni borrar fuera de la ronda', () => {
    const preparada = conPartida(serie(4, 7));

    expect(reducirFugaz(preparada, { tipo: 'teclear', digito: 3 })).toBe(preparada);
    expect(reducirFugaz(preparada, { tipo: 'borrar' })).toBe(preparada);
  });
});

describe('la partida', () => {
  it('pasa a la siguiente ronda con la entrada vacía y termina tras la última', () => {
    let e = conPartida(serie(1, 2), serie(3, 4));
    e = reducirFugaz(teclear(hastaElUltimo(empezar(e)), 3), { tipo: 'comprobar', tiempoMs: 800 });
    expect(partidaTerminadaFugaz(e)).toBe(false);

    e = empezar(e);
    expect(e).toMatchObject({ ronda: 1, fase: 'mostrando', visible: 0, entrada: '' });

    e = apagar(hastaElUltimo(e));
    expect(partidaTerminadaFugaz(e)).toBe(true);
    expect(empezar(e)).toBe(e);
  });

  it('tras un error de conexión, «Reintentar» vuelve a cargar', () => {
    const error = reducirFugaz(estadoInicialFugaz(), { tipo: 'errorPartida' });

    expect(reducirFugaz(error, { tipo: 'reintentar' }).fase).toBe('cargando');
  });

  it('resume con las mismas estrellas que los retos', () => {
    const jugada = (desenlace: 'acierto' | 'fallo' | 'tiempo') => ({ serie: serie(1, 2), dada: 3, desenlace, tiempoMs: 1000 });

    const perfecta = resumirFugaz(['acierto', 'acierto', 'acierto', 'acierto', 'acierto'].map((d) => jugada(d as 'acierto')));
    expect(perfecta).toMatchObject({ total: 5, aciertos: 5, rachaMaxima: 5, estrellas: 3 });

    const cuatro = resumirFugaz([jugada('acierto'), jugada('tiempo'), jugada('acierto'), jugada('acierto'), jugada('acierto')]);
    expect(cuatro).toMatchObject({ aciertos: 4, rachaMaxima: 3, estrellas: 2 });
  });
});

describe('huecos en pantalla', () => {
  it('nunca pone dos números seguidos en el mismo hueco, aunque el azar se repita', () => {
    const siempreIgual = () => 0.5;

    const huecos = huecosAlAzar(10, siempreIgual);

    expect(huecos).toHaveLength(10);
    huecos.slice(1).forEach((hueco, i) => expect(hueco).not.toBe(huecos[i]));
  });

  it('usa todos los huecos y solo esos', () => {
    const huecos = Array.from({ length: 200 }, () => huecosAlAzar(5)).flat();

    expect(new Set(huecos)).toEqual(new Set(Array.from({ length: HUECOS }, (_, i) => i)));
  });
});
