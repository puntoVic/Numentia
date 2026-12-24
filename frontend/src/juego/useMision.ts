import { useEffect, useReducer, useRef } from 'react';
import { pedirMision } from '../api/motor';
import { anotarRespuesta, solicitudDeMision } from '../progreso/misionLocal';
import { borrarReservaMision, leerReservaMision } from '../progreso/reservaLocal';
import { estadoInicialPartida, paraContar } from './juego';
import { hayQuePedirMision, reducirMision } from './mision';
import { usePartida } from './usePartida';

/** La misión de hoy: diez ejercicios de varios retos, que llegan todos juntos. Lo normal es que ya esperen en la tablet. */
export function useMision() {
  const [estado, despachar] = useReducer(reducirMision, undefined, () => {
    const preparada = leerReservaMision();
    const inicio = estadoInicialPartida();
    return preparada ? reducirMision(inicio, { tipo: 'misionRecibida', mision: preparada }) : inicio;
  });
  const peticionEnCurso = useRef(false);
  const guardadas = useRef(0);
  const pedir = hayQuePedirMision(estado);

  useEffect(() => {
    if (!pedir || peticionEnCurso.current) {
      return;
    }
    peticionEnCurso.current = true;
    despachar({ tipo: 'pedirLote' });
    pedirMision(solicitudDeMision())
      .then((mision) => despachar({ tipo: 'misionRecibida', mision }))
      .catch(() => despachar({ tipo: 'errorLote' }))
      .finally(() => {
        peticionEnCurso.current = false;
      });
  }, [pedir]);

  // Cada respuesta se guarda en cuanto se da, y una sola vez: cuenta aunque salga a mitad de la misión.
  useEffect(() => {
    if (guardadas.current === 0 && estado.respuestas.length > 0) {
      borrarReservaMision(); // Si sale a la mitad, la próxima vez no le tocan los mismos ejercicios.
    }
    for (const respuesta of estado.respuestas.slice(guardadas.current)) {
      anotarRespuesta(respuesta.problema.reto, paraContar(respuesta));
    }
    guardadas.current = estado.respuestas.length;
  }, [estado.respuestas]);

  return usePartida(estado, despachar);
}
