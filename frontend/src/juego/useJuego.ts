import { useEffect, useReducer, useRef } from 'react';
import type { TipoReto } from '../api/contratos';
import { pedirLote } from '../api/motor';
import { guardarDominio, guardarProgreso, leerDominio, leerProgreso } from '../progreso/progresoLocal';
import { guardarNivelAlcanzado } from '../progreso/recompensasLocal';
import { gastarDeReserva, leerReserva } from '../progreso/reservaLocal';
import { cantidadAPedir, estadoInicial, reducir, solicitudParaMotor } from './juego';
import { sonarSubidaNivel } from './sonidos';
import { usePartida } from './usePartida';

const DURACION_CELEBRACION_MS = 2200;

/** Una partida de un reto: conecta la lógica pura del juego con el motor, que ajusta el nivel, y con el progreso guardado. */
export function useJuego(reto: TipoReto) {
  const [estado, despachar] = useReducer(reducir, reto, (r) => {
    const progreso = leerProgreso(r);
    return estadoInicial(r, progreso.nivel, progreso.recientes, leerDominio(), leerReserva(r));
  });

  const partida = usePartida(estado, despachar);
  const peticionEnCurso = useRef(false);
  const revisadas = useRef(0);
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

  useEffect(() => {
    for (const { problema } of estado.respuestas.slice(revisadas.current)) {
      if (problema.deReserva) {
        gastarDeReserva(reto, problema);
      }
    }
    revisadas.current = estado.respuestas.length;
  }, [reto, estado.respuestas]);

  // El nivel puede volver a bajar antes de que acabe la partida, pero la pegatina ya está ganada.
  useEffect(() => {
    if (estado.nivel !== null) {
      guardarNivelAlcanzado(reto, estado.nivel);
    }
  }, [reto, estado.nivel]);

  return { ...partida, nivel: estado.nivel, celebrarNivel: estado.celebrarNivel };
}
