import type { Feedback } from './juego';

// Los retos con segundo intento: «La balanza» y «La máquina misteriosa». Tras el primer fallo se da una pista y se prueba
// otra vez. Para la partida y para el motor solo cuenta la primera respuesta; la segunda es para aprender.

export type Fase = 'pregunta' | 'otraVez' | 'acierto' | 'ayuda';

/** `feedback` es el de la primera respuesta, y `segunda`, lo que puso después si falló. */
export function faseDe(feedback: Feedback, segunda: number | null, correcta: number): Fase {
  if (feedback === 'ninguno') {
    return 'pregunta';
  }
  if (feedback === 'acierto' || segunda === correcta) {
    return 'acierto';
  }
  return segunda === null ? 'otraVez' : 'ayuda';
}
