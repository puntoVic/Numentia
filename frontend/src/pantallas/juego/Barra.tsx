import type { ReactNode } from 'react';
import { PROBLEMAS_POR_PARTIDA, type Respuesta } from '../../juego/juego';
import css from './PantallaJuego.module.css';

interface Props {
  respuestas: readonly Respuesta[];
  /** Arriba a la derecha: el nivel, o que es la misión. */
  insignia: ReactNode;
  onSalir: () => void;
}

/** Volver, cómo va la partida y a qué juega. */
export function Barra({ respuestas, insignia, onSalir }: Props) {
  return (
    <header className={css.barra}>
      <button className={css.salir} onClick={onSalir} aria-label="Volver al menú">
        ←
      </button>

      <ol className={css.progreso} aria-label={`Problema ${Math.min(respuestas.length + 1, PROBLEMAS_POR_PARTIDA)} de ${PROBLEMAS_POR_PARTIDA}`}>
        {Array.from({ length: PROBLEMAS_POR_PARTIDA }, (_, i) => {
          const respuesta = respuestas[i];
          const clase = !respuesta ? css.pendiente : respuesta.correcta ? css.bien : css.mal;
          return <li key={i} className={clase} />;
        })}
      </ol>

      <span className={css.nivel}>{insignia}</span>
    </header>
  );
}
