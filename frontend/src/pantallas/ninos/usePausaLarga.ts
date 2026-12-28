import { useEffect, useState } from 'react';
import { apuntarSalida, hayQuePreguntar } from '../../progreso/ninosLocal';

/**
 * Si la app ha estado un buen rato sin verse, la tablet puede haber cambiado de manos y toca preguntar quién juega.
 * Nunca a mitad de una partida ni con el resultado a la vista: entonces espera a que termine.
 */
export function usePausaLarga(enPartida: boolean, preguntar: () => void): void {
  const [toca, setToca] = useState(false);

  useEffect(() => {
    const alCambiar = () => {
      if (document.visibilityState === 'hidden') {
        apuntarSalida();
      } else if (hayQuePreguntar()) {
        setToca(true);
      }
    };
    const alCerrar = () => apuntarSalida();

    document.addEventListener('visibilitychange', alCambiar);
    window.addEventListener('pagehide', alCerrar); // Al recargarse por una actualización, no todos los navegadores avisan de lo otro.
    return () => {
      document.removeEventListener('visibilitychange', alCambiar);
      window.removeEventListener('pagehide', alCerrar);
    };
  }, []);

  useEffect(() => {
    if (toca && !enPartida) {
      setToca(false);
      preguntar();
    }
  }, [toca, enPartida, preguntar]);
}
