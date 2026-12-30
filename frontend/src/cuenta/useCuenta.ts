import { useEffect, useRef } from 'react';
import { leerConexion } from './conexionLocal';

/**
 * Guarda al terminar cada partida, y trae lo nuevo al abrir la app o volver a ella. Las dos cosas también cuando vuelve internet.
 * Sin cuenta no hace nada, ni siquiera cargar el código que lo hace.
 * @param enElMenu Es donde se puede cambiar lo de un niño sin que se le mueva nada delante.
 */
export function useCuenta(jugando: boolean, enElMenu: boolean, alTraer: () => void): void {
  const ahora = useRef({ enElMenu, alTraer });
  useEffect(() => {
    ahora.current = { enElMenu, alTraer };
  });

  useEffect(() => {
    if (jugando) {
      return;
    }
    const sincronizar = async () => {
      if (document.visibilityState !== 'visible' || leerConexion() === null) {
        return;
      }
      const pieza = await import('./sincronizar').catch(() => null); // Sin conexión y sin tenerla guardada: la próxima vez.
      if (await pieza?.sincronizar(() => ahora.current.enElMenu)) {
        ahora.current.alTraer();
      }
    };
    void sincronizar();
    const alCambiar = () => void sincronizar();
    document.addEventListener('visibilitychange', alCambiar);
    window.addEventListener('online', alCambiar);
    return () => {
      document.removeEventListener('visibilitychange', alCambiar);
      window.removeEventListener('online', alCambiar);
    };
  }, [jugando, enElMenu]);
}
