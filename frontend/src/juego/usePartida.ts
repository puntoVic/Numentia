import { type Dispatch, useCallback, useEffect, useRef } from 'react';
import { type AccionPartida, type EstadoPartida, partidaTerminada, pausaAntesDeSeguir, problemaActual } from './juego';
import { sonarAcierto, sonarFallo } from './sonidos';

/** Lo que comparten el juego de un reto y la misión de hoy: el cronómetro, el sonido y el paso de un problema al siguiente. */
export function usePartida(estado: EstadoPartida, despachar: Dispatch<AccionPartida>) {
  const inicioProblema = useRef(0);
  const actual = problemaActual(estado);

  // El cronómetro de cada problema arranca cuando aparece en pantalla.
  useEffect(() => {
    if (actual && estado.feedback === 'ninguno') {
      inicioProblema.current = performance.now();
    }
  }, [actual, estado.feedback]);

  // Tras un acierto, una pausa breve y siguiente problema. Tras un fallo se espera a «Seguir».
  useEffect(() => {
    const pausa = pausaAntesDeSeguir(estado.feedback);
    if (pausa === null) {
      return;
    }
    const temporizador = setTimeout(() => despachar({ tipo: 'siguiente' }), pausa);
    return () => clearTimeout(temporizador);
  }, [estado.feedback, estado.respuestas.length, despachar]);

  const teclear = useCallback((digito: number) => despachar({ tipo: 'teclear', digito }), [despachar]);
  const borrar = useCallback(() => despachar({ tipo: 'borrar' }), [despachar]);
  const reintentar = useCallback(() => despachar({ tipo: 'reintentar' }), [despachar]);
  const siguiente = useCallback(() => despachar({ tipo: 'siguiente' }), [despachar]);

  const comprobar = useCallback(() => {
    if (!actual || estado.feedback !== 'ninguno' || estado.entrada === '') {
      return;
    }
    // El sonido se lanza aquí, en el toque del niño: los navegadores solo permiten audio tras un gesto.
    if (Number(estado.entrada) === actual.respuestaCorrecta) {
      sonarAcierto();
    } else {
      sonarFallo();
    }
    despachar({
      tipo: 'comprobar',
      tiempoMs: performance.now() - inicioProblema.current,
      respondidoEn: new Date().toISOString(),
    });
  }, [actual, estado.feedback, estado.entrada, despachar]);

  return { estado, actual, terminada: partidaTerminada(estado), teclear, borrar, comprobar, reintentar, siguiente };
}

export type PartidaEnCurso = ReturnType<typeof usePartida>;
