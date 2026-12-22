import { useEffect, useState } from 'react';
import css from './Espera.module.css';
import juego from './PantallaJuego.module.css';

/** Con el servidor despierto la respuesta llega mucho antes: pasado este tiempo, es que estaba apagado. */
const EXPLICAR_TRAS_MS = 3000;

/** Mientras responde el motor. Si tarda, cuenta por qué, para que el niño no crea que se ha roto. */
export function Espera({ texto }: { texto: string }) {
  const [tarda, setTarda] = useState(false);

  useEffect(() => {
    const temporizador = setTimeout(() => setTarda(true), EXPLICAR_TRAS_MS);
    return () => clearTimeout(temporizador);
  }, []);

  return (
    <div className={juego.aviso} role="status">
      {tarda && (
        <span className={css.dormido} aria-hidden="true">
          😴
        </span>
      )}
      <p>
        {tarda ? 'Los números estaban dormidos' : texto}
        <span className={juego.puntos} />
      </p>
      {tarda && <p className={css.detalle}>Ya se están despertando. ¡En un minuto jugamos!</p>}
    </div>
  );
}
