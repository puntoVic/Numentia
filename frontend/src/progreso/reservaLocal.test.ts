import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Problema } from '../api/contratos';
import {
  borrarReservaFugaz,
  borrarReservaMision,
  gastarDeReserva,
  guardarReserva,
  guardarReservaFugaz,
  guardarReservaMision,
  leerReserva,
  leerReservaFugaz,
  leerReservaMision,
} from './reservaLocal';

const guardado = new Map<string, string>();

beforeEach(() => {
  guardado.clear();
  vi.stubGlobal('localStorage', {
    getItem: (clave: string) => guardado.get(clave) ?? null,
    setItem: (clave: string, valor: string) => guardado.set(clave, valor),
    removeItem: (clave: string) => guardado.delete(clave),
  });
});

afterEach(() => vi.unstubAllGlobals());

const problema = (a: number, b: number): Problema => ({
  a,
  operador: 'Suma',
  b,
  resultado: a + b,
  incognita: 'Resultado',
  nivel: 1,
  enunciado: `${a} + ${b} = ?`,
  respuestaCorrecta: a + b,
});

const enunciados = () => leerReserva('Dobles').map((e) => e.problema.enunciado);

describe('reserva de un reto', () => {
  it('cada ejercicio conserva su dibujo, y se gasta al responderlo', () => {
    guardarReserva('Dobles', { apoyo: 'Completo', problemas: [problema(1, 1), problema(2, 2), problema(1, 1)] });
    expect(leerReserva('Dobles')[0]).toEqual({ reto: 'Dobles', apoyo: 'Completo', problema: problema(1, 1) });

    gastarDeReserva('Dobles', problema(1, 1));
    expect(enunciados()).toEqual(['2 + 2 = ?', '1 + 1 = ?']);

    gastarDeReserva('Dobles', problema(9, 9));
    expect(enunciados()).toHaveLength(2);
  });

  it('cada reto tiene la suya', () => {
    guardarReserva('SumasHasta10', { apoyo: 'Abstracto', problemas: [problema(1, 2)] });
    expect(leerReserva('SumasHasta100')).toEqual([]);
  });

  it('«La balanza» guarda sus dos lados, y descarta el que venga estropeado', () => {
    const balanza: Problema = { ...problema(10, 3), incognita: 'SegundoTermino', otroLado: { a: 8, operador: 'Suma', b: 5 } };
    guardarReserva('Balanza', { apoyo: 'Completo', problemas: [balanza, { ...balanza, otroLado: { ...balanza.otroLado!, b: '5' as never } }] });

    expect(leerReserva('Balanza').map((e) => e.problema)).toEqual([balanza]);
  });

  it('un duelo guarda sus dos cartas, y sin la segunda se descarta', () => {
    const duelo: Problema = { ...problema(8, 5), incognita: 'Signo', respuestaCorrecta: 1, otroLado: { a: 11, operador: 'Suma', b: 0 } };
    guardarReserva('Duelo', { apoyo: 'Abstracto', problemas: [duelo, { ...duelo, otroLado: undefined }] });

    expect(leerReserva('Duelo').map((e) => e.problema)).toEqual([duelo]);
  });

  it('descarta lo que no se entiende: el juego no podría enseñarlo', () => {
    const bueno = { reto: 'Dobles', apoyo: 'Completo', problema: problema(4, 4) };
    guardado.set(
      'calculo-mental:reserva:Dobles',
      JSON.stringify([null, 7, { ...bueno, apoyo: 'Otro' }, { ...bueno, problema: { ...problema(1, 1), respuestaCorrecta: '2' } }, { reto: 'Dobles' }, bueno]),
    );
    expect(enunciados()).toEqual(['4 + 4 = ?']);

    guardado.set('calculo-mental:reserva:Dobles', '{estropeado');
    expect(enunciados()).toEqual([]);
  });
});

describe('reserva de la misión', () => {
  const ejercicios = Array.from({ length: 10 }, (_, i) => ({ reto: 'Dobles', apoyo: 'Abstracto', problema: problema(i, i) }) as const);

  it('se guarda entera, y con menos de diez ejercicios no vale', () => {
    guardarReservaMision({ dia: '2026-12-24', respuestas: 20, ejercicios: [...ejercicios] });
    expect(leerReservaMision()).toEqual({ dia: '2026-12-24', respuestas: 20, ejercicios });

    guardarReservaMision({ dia: '2026-12-24', respuestas: 20, ejercicios: ejercicios.slice(1) });
    expect(leerReservaMision()).toBeNull();
  });

  it('una vez empezada, se borra', () => {
    guardarReservaMision({ dia: '2026-12-24', respuestas: 20, ejercicios: [...ejercicios] });
    borrarReservaMision();
    expect(leerReservaMision()).toBeNull();
  });
});

describe('reserva de «Números fugaces»', () => {
  const series = Array.from({ length: 5 }, () => ({ numeros: [3, 7, 5], suma: 15 }));

  it('hay una para cada cantidad de números', () => {
    guardarReservaFugaz(3, series);
    expect(leerReservaFugaz(3)).toEqual(series);
    expect(leerReservaFugaz(4)).toBeNull();

    borrarReservaFugaz(3);
    expect(leerReservaFugaz(3)).toBeNull();
  });

  it('no vale si le falta una ronda o si una suma no cuadra', () => {
    guardarReservaFugaz(3, series.slice(1));
    expect(leerReservaFugaz(3)).toBeNull();

    guardarReservaFugaz(3, [...series.slice(1), { numeros: [3, 7, 5], suma: 16 }]);
    expect(leerReservaFugaz(3)).toBeNull();
  });
});
