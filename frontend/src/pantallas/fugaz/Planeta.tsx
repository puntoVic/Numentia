import { type ReactNode, useId } from 'react';
import type { Velocidad } from '../../juego/fugaz';
import css from './Planeta.module.css';

/** Color de fondo y dibujo de cada planeta, en un lienzo de 48 × 48 recortado en círculo. */
const DIBUJOS: Record<Velocidad, { fondo: string; detalle: ReactNode }> = {
  venus: {
    fondo: '#E8AE45',
    detalle: (
      <>
        <path d="M0 13c9-5 17 3 26 0s14-5 22-1v7c-9-4-15 2-24 3S8 17 0 20z" fill="#F7DB95" />
        <path d="M0 29c10-4 18 3 27 1s13-4 21-1v5c-8-2-14 2-23 3S9 33 0 35z" fill="#CF8A2B" />
        <path d="M8 42c8-3 20-2 32-3v9H8z" fill="#F7DB95" />
      </>
    ),
  },
  tierra: {
    fondo: '#2B83DB',
    detalle: (
      <>
        <path d="M7 10c5-6 13-8 17-5s-1 6-3 9 2 5-1 8-7-1-9-3-8-3-4-9z" fill="#45B05E" />
        <path d="M17 26c5-2 10 1 11 5s-4 6-5 10-4 4-6 0-5-13 0-15z" fill="#45B05E" />
        <path d="M33 13c4-3 10-1 14 4v14c-5 2-8-1-9-5s-8-2-8-6 0-5 3-7z" fill="#45B05E" />
        <path d="M26 9h12M4 25h9M30 38h11" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.85" />
      </>
    ),
  },
  jupiter: {
    fondo: '#EBCDA8',
    detalle: (
      <>
        <path d="M0 8h48v5H0zM0 28h48v7H0z" fill="#C07F4E" />
        <path d="M0 17h48v5H0zM0 40h48v4H0z" fill="#D9A373" />
        <ellipse cx="32" cy="31" rx="7" ry="4.5" fill="#C8472B" stroke="#F6E6D0" strokeWidth="1.5" />
      </>
    ),
  },
};

/** El planeta que da nombre a cada velocidad. Mide lo mismo que la letra y es decorativo: el nombre va aparte. */
export function Planeta({ planeta }: { planeta: Velocidad }) {
  return (
    <svg className={css.planeta} viewBox="0 0 48 48" aria-hidden="true">
      <DiscoPlaneta planeta={planeta} />
    </svg>
  );
}

/** Solo el dibujo, en un lienzo de 48 × 48: para ponerlo dentro de otro, como en las pegatinas. */
export function DiscoPlaneta({ planeta }: { planeta: Velocidad }) {
  const recorte = useId();
  const { fondo, detalle } = DIBUJOS[planeta];

  return (
    <>
      <clipPath id={recorte}>
        <circle cx="24" cy="24" r="23" />
      </clipPath>
      <g clipPath={`url(#${recorte})`}>
        <rect width="48" height="48" fill={fondo} />
        {detalle}
        <path d="M34 0c10 8 10 38-8 48h22V0z" fill="#1B1B3A" opacity="0.16" />
      </g>
    </>
  );
}
