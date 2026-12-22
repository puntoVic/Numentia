import type { ReactNode } from 'react';
import juego from '../juego/PantallaJuego.module.css';
import css from './Cabecera.module.css';

/** Título centrado y botón de volver, para las pantallas en las que se elige algo antes de jugar. */
export function Cabecera({ onSalir, children }: { onSalir: () => void; children: ReactNode }) {
  return (
    <header className={css.cabecera}>
      <button className={juego.salir} onClick={onSalir} aria-label="Volver al menú">
        ←
      </button>
      <h1 className={css.titulo}>{children}</h1>
    </header>
  );
}
