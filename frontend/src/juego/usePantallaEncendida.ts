import { useEffect } from 'react';

/** Evita que la tablet apague la pantalla mientras el niño piensa la respuesta. */
export function usePantallaEncendida(): void {
  useEffect(() => {
    let bloqueo: WakeLockSentinel | null = null;
    let activo = true;

    const pedir = async () => {
      try {
        const nuevo = await navigator.wakeLock?.request('screen');
        if (activo) {
          bloqueo = nuevo ?? null;
        } else {
          void nuevo?.release();
        }
      } catch {
        // No soportado o denegado: la pantalla seguirá su temporizador normal.
      }
    };

    // El bloqueo se pierde al cambiar de app: se vuelve a pedir al volver.
    const alCambiarVisibilidad = () => {
      if (document.visibilityState === 'visible') {
        void pedir();
      }
    };

    void pedir();
    document.addEventListener('visibilitychange', alCambiarVisibilidad);

    return () => {
      activo = false;
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
      void bloqueo?.release();
    };
  }, []);
}
