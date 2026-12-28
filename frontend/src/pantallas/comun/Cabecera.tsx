import type { ReactNode } from 'react';
import juego from '../juego/PantallaJuego.module.css';
import css from './Cabecera.module.css';

interface Props {
  onSalir: () => void;
  /** Adónde lleva el botón, para quien no ve la pantalla. */
  volver?: string;
  children: ReactNode;
}

/** Título centrado y botón de volver, para las pantallas en las que se elige algo antes de jugar. */
export function Cabecera({ onSalir, volver = 'Volver al menú', children }: Props) {
  return (
    <header className={css.cabecera}>
      <button className={juego.salir} onClick={onSalir} aria-label={volver}>
        ←
      </button>
      <h1 className={css.titulo}>{children}</h1>
    </header>
  );
}
