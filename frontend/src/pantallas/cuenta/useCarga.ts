import { useCallback, useEffect, useState } from 'react';

type Carga<T> = { tipo: 'cargando' } | { tipo: 'lista'; datos: T } | { tipo: 'fallo'; error: unknown };

/** Pide algo al abrir la pantalla, y otra vez cuando se le dice. Lo que llega tarde, si ya se ha cerrado, no cuenta. */
export function useCarga<T>(pedir: () => Promise<T>): [Carga<T>, () => void] {
  const [carga, setCarga] = useState<Carga<T>>({ tipo: 'cargando' });
  const [vez, setVez] = useState(0);

  useEffect(() => {
    let cerrada = false;
    const poner = (nueva: Carga<T>) => !cerrada && setCarga(nueva);
    pedir().then(
      (datos) => poner({ tipo: 'lista', datos }),
      (error: unknown) => poner({ tipo: 'fallo', error }),
    );
    return () => {
      cerrada = true;
    };
    // Solo al abrir y al pedirlo otra vez: `pedir` es una función nueva cada vez que se pinta.
  }, [vez]);

  const otraVez = useCallback(() => {
    setCarga({ tipo: 'cargando' });
    setVez((v) => v + 1);
  }, []);
  return [carga, otraVez];
}
