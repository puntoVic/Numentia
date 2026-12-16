import { useCallback, useEffect, useReducer, useRef } from 'react';
import type { TipoReto } from '../api/contratos';
import { pedirLote } from '../api/motor';
import { guardarProgreso, leerProgreso } from '../progreso/progresoLocal';
import {
  cantidadAPedir,
  estadoInicial,
  partidaTerminada,
  problemaActual,
  recientesParaMotor,
  reducir,
  vistosParaMotor,
} from './juego';
import { sonarAcierto, sonarFallo, sonarSubidaNivel } from './sonidos';

const PAUSA_TRAS_ACIERTO_MS = 800;
const PAUSA_TRAS_FALLO_MS = 1800; // da tiempo a ver la respuesta correcta
const DURACION_CELEBRACION_MS = 2200;

/** Conecta la lógica pura del juego con el motor, los temporizadores, el sonido y el progreso guardado. */
export function useJuego(reto: TipoReto) {
  const [estado, despachar] = useReducer(reducir, reto, (r) => {
    const progreso = leerProgreso(r);
    return estadoInicial(r, progreso.nivel, progreso.recientes);
  });

  const peticionEnCurso = useRef(false);
  const inicioProblema = useRef(0);
  const actual = problemaActual(estado);
  const cantidad = cantidadAPedir(estado);

  // Pedir lotes por adelantado, para que el siguiente problema ya esté en la tablet.
  useEffect(() => {
    if (cantidad === 0 || peticionEnCurso.current) {
      return;
    }
    peticionEnCurso.current = true;
    despachar({ tipo: 'pedirLote' });
    pedirLote({ reto, nivel: estado.nivel, cantidad, recientes: recientesParaMotor(estado), evitar: vistosParaMotor(estado) })
      .then((lote) => despachar({ tipo: 'loteRecibido', lote }))
      .catch(() => despachar({ tipo: 'errorLote' }))
      .finally(() => {
        peticionEnCurso.current = false;
      });
  }, [cantidad, reto, estado]);

  // El cronómetro de cada problema arranca cuando aparece en pantalla.
  useEffect(() => {
    if (actual && estado.feedback === 'ninguno') {
      inicioProblema.current = performance.now();
    }
  }, [actual, estado.feedback]);

  // Tras el acierto o el fallo, una pausa breve y siguiente problema.
  useEffect(() => {
    if (estado.feedback === 'ninguno') {
      return;
    }
    const pausa = estado.feedback === 'acierto' ? PAUSA_TRAS_ACIERTO_MS : PAUSA_TRAS_FALLO_MS;
    const temporizador = setTimeout(() => despachar({ tipo: 'siguiente' }), pausa);
    return () => clearTimeout(temporizador);
  }, [estado.feedback, estado.respuestas.length]);

  useEffect(() => {
    if (estado.celebrarNivel === null) {
      return;
    }
    sonarSubidaNivel();
    const temporizador = setTimeout(() => despachar({ tipo: 'ocultarCelebracion' }), DURACION_CELEBRACION_MS);
    return () => clearTimeout(temporizador);
  }, [estado.celebrarNivel]);

  // Guardar nivel y respuestas en cada paso: si sale a mitad de partida, no se pierde nada.
  useEffect(() => {
    guardarProgreso(reto, { nivel: estado.nivel, recientes: recientesParaMotor(estado) });
    // Solo cuando cambian el nivel o las respuestas, no en cada tecla.
  }, [reto, estado.nivel, estado.respuestas.length]);

  const teclear = useCallback((digito: number) => despachar({ tipo: 'teclear', digito }), []);
  const borrar = useCallback(() => despachar({ tipo: 'borrar' }), []);
  const reintentar = useCallback(() => despachar({ tipo: 'reintentar' }), []);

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
    despachar({ tipo: 'comprobar', tiempoMs: performance.now() - inicioProblema.current });
  }, [actual, estado.feedback, estado.entrada]);

  return {
    estado,
    actual,
    terminada: partidaTerminada(estado),
    teclear,
    borrar,
    comprobar,
    reintentar,
  };
}
