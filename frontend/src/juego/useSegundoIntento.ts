import { useCallback, useEffect, useState } from 'react';
import { cifrasMaximas } from '../progreso/retos';
import { conDigito, pausaAntesDeSeguir, type ProblemaEnCola } from './juego';
import { faseDe } from './segundoIntento';
import { sonarAcierto, sonarFallo } from './sonidos';
import type { PartidaEnCurso } from './usePartida';
import { useTecladoFisico } from './useTecladoFisico';

/** En qué momento está el ejercicio y qué hace cada tecla. Se monta uno por ejercicio: el segundo intento empieza vacío. */
export function useSegundoIntento(partida: PartidaEnCurso, { reto, respuestaCorrecta: correcta }: ProblemaEnCola) {
  const { estado, siguiente } = partida;
  const { feedback, respuestas } = estado;

  const [entradaSegunda, setEntradaSegunda] = useState('');
  const [segunda, setSegunda] = useState<number | null>(null);
  const fase = faseDe(feedback, segunda, correcta);
  const otraVez = fase === 'otraVez';
  const aLaSegunda = fase === 'acierto' && feedback === 'fallo';

  // A la primera, el paso al siguiente lo da la partida. A la segunda, para ella sigue siendo un fallo.
  useEffect(() => {
    const pausa = pausaAntesDeSeguir('acierto', reto);
    if (!aLaSegunda || pausa === null) {
      return;
    }
    const temporizador = setTimeout(siguiente, pausa);
    return () => clearTimeout(temporizador);
  }, [aLaSegunda, reto, siguiente]);

  const comprobarSegunda = useCallback(() => {
    if (entradaSegunda !== '') {
      (Number(entradaSegunda) === correcta ? sonarAcierto : sonarFallo)();
      setSegunda(Number(entradaSegunda));
    }
  }, [entradaSegunda, correcta]);

  const teclearSegunda = useCallback((digito: number) => setEntradaSegunda((e) => conDigito(e, digito, cifrasMaximas(reto))), [reto]);
  const borrarSegunda = useCallback(() => setEntradaSegunda((e) => e.slice(0, -1)), []);

  const teclado = {
    entrada: otraVez ? entradaSegunda : estado.entrada,
    bloqueado: fase === 'acierto' || fase === 'ayuda',
    onDigito: otraVez ? teclearSegunda : partida.teclear,
    onBorrar: otraVez ? borrarSegunda : partida.borrar,
    onComprobar: otraVez ? comprobarSegunda : partida.comprobar,
  };
  useTecladoFisico(teclado.onDigito, teclado.onBorrar, fase === 'ayuda' ? siguiente : teclado.onComprobar);

  return {
    fase,
    /** Lo que contestó la primera vez, o cero si todavía nada. */
    primera: feedback === 'ninguno' ? 0 : respuestas[respuestas.length - 1]!.dada,
    aLaSegunda,
    /** Para pasárselo tal cual a `Teclado`. */
    teclado,
  };
}
