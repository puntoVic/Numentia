import type { CSSProperties } from 'react';
import type { Punto } from '../../juego/ayudas';
import css from './MarcoDiez.module.css';

export interface Hueco {
  punto: Punto;
  /** Late al final de la animación: son los puntos que forman la respuesta. */
  resaltado?: boolean;
  /** Variables de animación: --retraso, --retraso-quitar y --retraso-latido. */
  estilo?: CSSProperties;
}

/**
 * Marco de 10 (2 filas de 5), como los de clase, o una sola fila.
 * Solo dibuja: qué punto va en cada hueco lo decide quien lo usa, que también puede cambiar su tamaño
 * (--celda-marco) y lo que tardan en brotar los puntos (--brotar).
 */
export function MarcoDiez({ huecos }: { huecos: readonly Hueco[] }) {
  return (
    <span className={css.marco}>
      {huecos.map((hueco, i) => (
        <span key={i} className={css.hueco}>
          {hueco.punto !== 'vacio' && (
            <span
              className={[css.punto, css[hueco.punto], hueco.resaltado && css.resaltado].filter(Boolean).join(' ')}
              style={hueco.estilo}
            />
          )}
        </span>
      ))}
    </span>
  );
}
