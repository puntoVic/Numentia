import { useCallback, useEffect, useReducer, useRef } from 'react';
import type { TipoReto } from '../api/contratos';
import { pedirLote } from '../api/motor';
import { guardarDominio, guardarProgreso, leerDominio, leerProgreso } from '../progreso/progresoLocal';
import { guardarNivelAlcanzado } from '../progreso/recompensasLocal';
import {
  cantidadAPedir,
  estadoInicial,
  partidaTerminada,
  pausaAntesDeSeguir,
  problemaActual,
  reducir,
  solicitudParaMotor,
} from './juego';
import { sonarAcierto, sonarFallo, sonarSubidaNivel } from './sonidos';

const DURACION_CELEBRACION_MS = 2200;

/** Conecta la lógica pura del juego con el motor, los temporizadores, el sonido y el progreso guardado. */
export function useJuego(reto: TipoReto) {
  const [estado, despachar] = useReducer(reducir, reto, (r) => {
    const progreso = leerProgreso(r);
    return estadoInicial(r, progreso.nivel, progreso.recientes, leerDominio());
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
    const solicitud = solicitudParaMotor(estado);
    pedirLote(solicitud)
      .then((lote) => despachar({ tipo: 'loteRecibido', lote, contadas: solicitud.recientes.length }))
      .catch(() => despachar({ tipo: 'errorLote' }))
      .finally(() => {
        peticionEnCurso.current = false;
      });
  }, [cantidad, estado]);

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
  }, [estado.feedback, estado.respuestas.length]);

  useEffect(() => {
    if (estado.celebrarNivel === null) {
      return;
    }
    sonarSubidaNivel();
    const temporizador = setTimeout(() => despachar({ tipo: 'ocultarCelebracion' }), DURACION_CELEBRACION_MS);
    return () => clearTimeout(temporizador);
  }, [estado.celebrarNivel]);

  // Guardar en cada paso: si sale a mitad de partida, no se pierde nada. El dominio y las respuestas
  // sin contar cambian a la vez, así que se guardan juntos: por separado, una respuesta contaría dos veces.
  useEffect(() => {
    guardarProgreso(reto, { nivel: estado.nivel, recientes: estado.sinContar });
    guardarDominio(estado.dominio);
  }, [reto, estado.nivel, estado.sinContar, estado.dominio]);

  // El nivel puede volver a bajar antes de que acabe la partida, pero la pegatina ya está ganada.
  useEffect(() => {
    if (estado.nivel !== null) {
      guardarNivelAlcanzado(reto, estado.nivel);
    }
  }, [reto, estado.nivel]);

  const teclear = useCallback((digito: number) => despachar({ tipo: 'teclear', digito }), []);
  const borrar = useCallback(() => despachar({ tipo: 'borrar' }), []);
  const reintentar = useCallback(() => despachar({ tipo: 'reintentar' }), []);
  const siguiente = useCallback(() => despachar({ tipo: 'siguiente' }), []);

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
    siguiente,
  };
}
