import { useEffect, useState } from 'react';

// El service worker abre la app con lo que ya tiene guardado y descarga la versión nueva por detrás. Sin esto, la
// nueva no se veía hasta la segunda vez que se abría la app, y volver a ella sin cerrarla no contaba.

/** Avisa cuando la versión nueva ya está descargada, y la busca cada vez que se vuelve a la app. */
export function vigilarVersion(alLlegar: () => void): () => void {
  if (!('serviceWorker' in navigator)) {
    return () => {};
  }
  const trabajador = navigator.serviceWorker;

  // La primera vez que se abre la app también toma el control, pero no hay nada anterior que cambiar.
  let habiaVersion = trabajador.controller !== null;
  const alTomarControl = () => {
    if (habiaVersion) {
      alLlegar();
    }
    habiaVersion = true;
  };

  const buscar = () => {
    if (document.visibilityState === 'visible') {
      trabajador
        .getRegistration()
        .then((registro) => registro?.update())
        .catch(() => {
          // Sin conexión: se sigue con la que hay y se busca la próxima vez.
        });
    }
  };

  trabajador.addEventListener('controllerchange', alTomarControl);
  document.addEventListener('visibilitychange', buscar);
  return () => {
    trabajador.removeEventListener('controllerchange', alTomarControl);
    document.removeEventListener('visibilitychange', buscar);
  };
}

/** Pasa a la versión nueva en cuanto se puede: nunca a mitad de una partida ni con el resultado a la vista. */
export function useActualizacion(sePuede: boolean): void {
  const [hayNueva, setHayNueva] = useState(false);

  useEffect(() => vigilarVersion(() => setHayNueva(true)), []);

  useEffect(() => {
    if (hayNueva && sePuede) {
      location.reload();
    }
  }, [hayNueva, sePuede]);
}
