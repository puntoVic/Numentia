import { useCallback, useEffect, useReducer, useRef } from 'react';
import { pedirPartidaFugaz } from '../api/motor';
import { anotarRondaFugaz } from '../progreso/diarioLocal';
import { borrarReservaFugaz, leerReservaFugaz } from '../progreso/reservaLocal';
import {
  type ConfigFugaz,
  estadoInicialFugaz,
  huecosAlAzar,
  infoVelocidad,
  partidaTerminadaFugaz,
  puedeComprobar,
  reducirFugaz,
  RONDAS_POR_PARTIDA,
  tiempoDeNumero,
} from './fugaz';
import { desbloquearAudio, sonarAcierto, sonarFallo, sonarNumero } from './sonidos';

/**
 * Conecta la lógica pura de «Números fugaces» con el motor y el sonido.
 *
 * No hay temporizadores: el ritmo lo marca la animación de cada número (ver PantallaFugaz).
 * Así lo que el niño ve y lo que cuenta el juego no se separan nunca, aunque el navegador
 * tarde en pintar o la pestaña quede en segundo plano.
 */
export function useFugaz(config: ConfigFugaz) {
  const [estado, despachar] = useReducer(reducirFugaz, undefined, () => {
    const series = leerReservaFugaz(config.cantidad);
    const inicio = estadoInicialFugaz();
    return series ? reducirFugaz(inicio, { tipo: 'partidaRecibida', series }) : inicio;
  });
  const velocidad = infoVelocidad(config.velocidad);
  const peticionEnCurso = useRef(false);
  const ultimaAparicion = useRef(0);

  // Si no había una guardada, la partida entera se pide al entrar (y otra vez tras «Reintentar»): entre rondas
  // no se espera a la red.
  useEffect(() => {
    if (estado.fase !== 'cargando' || peticionEnCurso.current) {
      return;
    }
    peticionEnCurso.current = true;
    pedirPartidaFugaz({ cantidad: config.cantidad, rondas: RONDAS_POR_PARTIDA })
      .then((partida) => despachar({ tipo: 'partidaRecibida', series: partida.rondas }))
      .catch(() => despachar({ tipo: 'errorPartida' }))
      .finally(() => {
        peticionEnCurso.current = false;
      });
  }, [estado.fase, config.cantidad]);

  /** Un número empieza a verse: suena y, si es el último, desde aquí corre el tiempo de respuesta. */
  const numeroAparecido = useCallback(() => {
    sonarNumero();
    ultimaAparicion.current = performance.now();
  }, []);

  /** A un número le queda solo el solape: sale el siguiente. */
  const relevo = useCallback((indice: number) => despachar({ tipo: 'relevo', indice }), []);

  /** Un número terminó de desvanecerse. Si era el último, se acabó el tiempo. */
  const numeroApagado = useCallback(
    (indice: number) => despachar({ tipo: 'numeroApagado', indice, tiempoMs: tiempoDeNumero(velocidad, true).duracionMs }),
    [velocidad],
  );

  // Al cerrar cada ronda, un sonido y al diario, tanto si se comprueba como si se acaba el tiempo.
  const ultimaJugada = estado.jugadas[estado.jugadas.length - 1];
  useEffect(() => {
    if (ultimaJugada) {
      const acierto = ultimaJugada.desenlace === 'acierto';
      (acierto ? sonarAcierto : sonarFallo)();
      anotarRondaFugaz(acierto);
    }
  }, [ultimaJugada]);

  const empezar = useCallback(() => {
    // En el toque del niño: los navegadores solo dejan sonar audio después de un gesto.
    desbloquearAudio();
    if (estado.fase === 'preparada') {
      borrarReservaFugaz(config.cantidad); // En cuanto ve los números, esta partida ya no se puede repetir.
    }
    despachar({ tipo: 'empezar', huecos: huecosAlAzar(config.cantidad) });
  }, [config.cantidad, estado.fase]);

  const teclear = useCallback((digito: number) => despachar({ tipo: 'teclear', digito }), []);
  const borrar = useCallback(() => despachar({ tipo: 'borrar' }), []);
  const reintentar = useCallback(() => despachar({ tipo: 'reintentar' }), []);
  const comprobar = useCallback(
    () => despachar({ tipo: 'comprobar', tiempoMs: performance.now() - ultimaAparicion.current }),
    [],
  );

  return {
    estado,
    velocidad,
    terminada: partidaTerminadaFugaz(estado),
    puedeComprobar: puedeComprobar(estado),
    empezar,
    teclear,
    borrar,
    comprobar,
    reintentar,
    numeroAparecido,
    relevo,
    numeroApagado,
  };
}
