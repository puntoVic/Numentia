import type { ReactNode } from 'react';
import type { Dibujo } from '../../progreso/ninosLocal';

const TINTA = '#23264A';
const ojo = (x: number, y: number, r = 5) => (
  <>
    <circle cx={x} cy={y} r={r} fill="#fff" />
    <circle cx={x + 0.6} cy={y + 0.6} r={r * 0.5} fill={TINTA} />
  </>
);
const boca = (y: number, ancho = 5) => (
  <path d={`M${24 - ancho} ${y}q${ancho} ${ancho} ${2 * ancho} 0`} fill="none" stroke={TINTA} strokeWidth="2.2" strokeLinecap="round" />
);
const antena = (x: number, color: string, giro = 0) => (
  <g transform={`rotate(${giro} 24 24)`}>
    <path d={`M${x} 14V7`} stroke={color} strokeWidth="2.6" strokeLinecap="round" />
    <circle cx={x} cy="5.6" r="2.8" fill="#FFC22E" />
  </g>
);

/** Cada uno con su forma, y no solo con su color. */
const FIGURAS: Record<Dibujo, ReactNode> = {
  bip: (
    <>
      {antena(24, '#1E9A5F')}
      <path d="M15 40v4M33 40v4" stroke="#1E9A5F" strokeWidth="5" strokeLinecap="round" />
      <circle cx="24" cy="27" r="15" fill="#2DBE78" />
      {ojo(18, 25)}
      {ojo(30, 25)}
      {boca(34)}
    </>
  ),
  chispa: (
    <>
      <path d="M24 5c3 8 15 15 15 26 0 8-6.5 13-15 13S9 39 9 31C9 20 21 13 24 5z" fill="#FF9F2E" />
      {ojo(18, 28)}
      {ojo(30, 28)}
      {boca(36, 4)}
    </>
  ),
  cubo: (
    <>
      {antena(15, '#6A3FD0', -8)}
      {antena(33, '#6A3FD0', 8)}
      <rect x="8" y="13" width="32" height="30" rx="8" fill="#8A5CF0" />
      {ojo(15.5, 25, 4)}
      {ojo(24, 22, 4)}
      {ojo(32.5, 25, 4)}
      <path d="M17 34h14" stroke={TINTA} strokeWidth="2.2" strokeLinecap="round" />
    </>
  ),
  nube: (
    <>
      <path d="M12 40a9 9 0 0 1-2-17.5A9.5 9.5 0 0 1 21 11a10 10 0 0 1 16 8 10.5 10.5 0 0 1 0 21z" fill="#4BA0F0" />
      {ojo(18, 26, 4.5)}
      {ojo(31, 26, 4.5)}
      {boca(33, 4)}
    </>
  ),
  zum: (
    <>
      <path d="M13 17 9 5l11 7zM35 17l4-12-11 7z" fill="#B8401A" />
      <path d="M24 9 41 40c1 2-1 4-3 4H10c-2 0-4-2-3-4z" fill="#E8602C" />
      {ojo(19, 28, 4.5)}
      {ojo(29, 28, 4.5)}
      <path d="M17 36h14l-2.3 3.5-2.3-3.5-2.4 3.5-2.3-3.5-2.3 3.5z" fill="#fff" stroke={TINTA} strokeWidth="1.4" strokeLinejoin="round" />
    </>
  ),
  pompon: (
    <>
      <g fill="#EE6BA8">
        <circle cx="24" cy="26" r="13" />
        {Array.from({ length: 10 }, (_, i) => (
          <circle key={i} cx={24 + 13 * Math.cos((i * Math.PI) / 5)} cy={26 + 13 * Math.sin((i * Math.PI) / 5)} r="5" />
        ))}
      </g>
      {ojo(18.5, 23, 5)}
      {ojo(29.5, 23, 5)}
      <circle cx="24" cy="32" r="3" fill={TINTA} />
    </>
  ),
};

export const Retrato = ({ dibujo }: { dibujo: Dibujo }) => (
  <svg viewBox="0 0 48 48" width="1em" height="1em" aria-hidden="true">
    {FIGURAS[dibujo]}
  </svg>
);
