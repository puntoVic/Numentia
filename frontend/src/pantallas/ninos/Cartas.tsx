import type { ReactNode } from 'react';
import type { Dibujo } from '../../progreso/ninosLocal';
import css from './Cartas.module.css';
import { Retrato } from './Retrato';

/** Con una o dos, más grandes. Siempre caben todas sin desplazar. */
export const Cartas = ({ cuantas, children }: { cuantas: number; children: ReactNode }) => (
  <div className={`${css.cartas} ${cuantas > 2 ? css.muchas : ''}`}>{children}</div>
);

interface PropsCarta {
  dibujo: Dibujo;
  texto: string;
  ocupado?: boolean;
  onClick: () => void;
}

export const Carta = ({ dibujo, texto, ocupado = false, onClick }: PropsCarta) => (
  <button className={css.carta} disabled={ocupado} onClick={onClick}>
    <Retrato dibujo={dibujo} />
    <span>{texto}</span>
  </button>
);
