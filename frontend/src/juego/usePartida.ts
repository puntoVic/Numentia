import { type Dispatch, useCallback, useEffect, useRef } from 'react';
import { anotarReto } from '../progreso/diarioLocal';
import { type AccionPartida, type EstadoPartida, partidaTerminada, pausaAntesDeSeguir, problemaActual } from './juego';
import { sonarAcierto, sonarFallo } from './sonidos';

/** Lo que comparten el juego de un reto y la misión de hoy: el cronómetro, el sonido, el diario y el paso de un problema al siguiente. */
export function usePartida(estado: EstadoPartida, despachar: Dispatch<AccionPartida>) {
  const inicioProblema = useRef(0);
  const anotadas = useRef(0);
  const actual = problemaActual(estado);
  const reto = actual?.reto;

  // El cronómetro de cada problema arranca cuando aparece en pantalla.
  useEffect(() => {
    if (actual && estado.feedback === 'ninguno') {
      inicioProblema.current = performance.now();
    }
  }, [actual, estado.feedback]);

  // Tras un acierto, una pausa breve y siguiente problema. Tras un fallo se espera a «Seguir».
  useEffect(() => {
    const pausa = pausaAntesDeSeguir(estado.feedback, reto);
    if (pausa === null) {
      return;
    }
    const temporizador = setTimeout(() => despachar({ tipo: 'siguiente' }), pausa);
    return () => clearTimeout(temporizador);
  }, [estado.feedback, estado.respuestas.length, reto, despachar]);

  // Cada respuesta va al diario en cuanto se da, y una sola vez: cuenta aunque salga a mitad de la partida.
  useEffect(() => {
    estado.respuestas.slice(anotadas.current).forEach(anotarReto);
    anotadas.current = estado.respuestas.length;
  }, [estado.respuestas]);

  const teclear = useCallback((digito: number) => despachar({ tipo: 'teclear', digito }), [despachar]);
  const borrar = useCallback(() => despachar({ tipo: 'borrar' }), [despachar]);
  const reintentar = useCallback(() => despachar({ tipo: 'reintentar' }), [despachar]);
  const siguiente = useCallback(() => despachar({ tipo: 'siguiente' }), [despachar]);

  const comprobar = useCallback(() => {
    if (!actual || estado.feedback !== 'ninguno' || estado.entrada === '') {
      return;
    }
    sonar(Number(estado.entrada) === actual.respuestaCorrecta);
    despachar({ tipo: 'comprobar', tiempoMs: performance.now() - inicioProblema.current, respondidoEn: new Date().toISOString() });
  }, [actual, estado.feedback, estado.entrada, despachar]);

  /** Para lo que se contesta de un toque. El tiempo lo mide la pantalla: no siempre corre desde que aparece el problema. */
  const responder = useCallback(
    (dada: number, tiempoMs: number) => {
      if (!actual || estado.feedback !== 'ninguno') {
        return;
      }
      sonar(dada === actual.respuestaCorrecta);
      despachar({ tipo: 'responder', dada, tiempoMs, respondidoEn: new Date().toISOString() });
    },
    [actual, estado.feedback, despachar],
  );

  return { estado, actual, terminada: partidaTerminada(estado), teclear, borrar, comprobar, responder, reintentar, siguiente };
}

/** Se llama en el toque del niño: los navegadores solo permiten audio tras un gesto. */
const sonar = (correcta: boolean) => (correcta ? sonarAcierto() : sonarFallo());

export type PartidaEnCurso = ReturnType<typeof usePartida>;
