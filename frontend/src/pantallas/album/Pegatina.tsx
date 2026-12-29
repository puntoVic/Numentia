import type { ReactNode } from 'react';
import type { IdPegatina } from '../../progreso/pegatinas';
import { DiscoPlaneta } from '../fugaz/Planeta';
import css from './Pegatina.module.css';

/** Una estrella de cinco puntas centrada en (0, 0) y de radio 10. */
const ESTRELLA = 'M0-10l2.9 6.1 6.7.8-4.9 4.6 1.3 6.7L0 5l-6 3.2 1.3-6.7-4.9-4.6 6.7-.8z';

const estrella = (x: number, y: number, escala: number, color: string) => (
  <path d={ESTRELLA} transform={`translate(${x} ${y}) scale(${escala})`} fill={color} stroke={color} strokeWidth="1.5" strokeLinejoin="round" />
);

const planeta = (id: 'venus' | 'tierra' | 'jupiter') => (
  <g transform="translate(8.4 8.4) scale(0.65)">
    <DiscoPlaneta planeta={id} />
  </g>
);

const casco = (x: number, y: number, visor: string) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M-9 17c0-6 3-9 9-9s9 3 9 9z" fill="#DDE1F2" />
    <circle r="9" fill="#fff" />
    <rect x="-6.5" y="-4.5" width="13" height="9.5" rx="4.7" fill={visor} />
    <path d="M-3.5-1.5c.6-1 1.6-1.6 3-1.6" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" fill="none" />
  </g>
);

/** Dibujos propios, en un lienzo de 48 × 48 sobre un cielo de noche. */
const DIBUJOS: Record<IdPegatina, ReactNode> = {
  satelite: (
    <g transform="rotate(-20 24 24)">
      <path d="M12 24h24M24 17v-6" stroke="#fff" strokeWidth="2" />
      <rect x="19" y="16.5" width="10" height="15" rx="2.5" fill="#DDE1F2" />
      <path d="M21.5 21h5M21.5 25h5" stroke="#8A90B5" strokeWidth="1.8" strokeLinecap="round" />
      <rect x="5.5" y="19" width="10.5" height="10" rx="1" fill="#4BA0F0" />
      <rect x="32" y="19" width="10.5" height="10" rx="1" fill="#4BA0F0" />
      <path d="M10.7 19v10M37.3 19v10M5.5 24H16M32 24h10.5" stroke="#23264A" strokeWidth="1" />
      <circle cx="24" cy="10" r="2.6" fill="#FFC22E" />
    </g>
  ),
  cohete: (
    <g transform="rotate(20 24 24)">
      <path d="M20 33h8l-4 9.5z" fill="#FFC22E" />
      <path d="M16.5 23l-5.5 10.5h7zM31.5 23l5.5 10.5h-7z" fill="#E0601B" />
      <path d="M24 5.5c5.8 5 8 11 8 17.5v10.5H16V23c0-6.5 2.2-12.5 8-17.5z" fill="#fff" />
      <path d="M24 5.5c2.6 2.2 4.5 4.7 5.8 7.5H18.2c1.3-2.8 3.2-5.3 5.8-7.5z" fill="#E0601B" />
      <circle cx="24" cy="21" r="4.3" fill="#4BA0F0" stroke="#8A90B5" strokeWidth="1.5" />
    </g>
  ),
  estacion: (
    <>
      <path d="M6 24h36" stroke="#8A90B5" strokeWidth="2.5" />
      <rect x="6" y="11" width="6.5" height="26" rx="1" fill="#4BA0F0" />
      <rect x="35.5" y="11" width="6.5" height="26" rx="1" fill="#4BA0F0" />
      <path d="M6 17.5h6.5M6 30.5h6.5M35.5 17.5H42M35.5 30.5H42" stroke="#23264A" strokeWidth="1.2" />
      <rect x="20" y="10" width="8" height="28" rx="4" fill="#DDE1F2" />
      <rect x="15" y="19.5" width="18" height="9" rx="4.5" fill="#fff" />
      <circle cx="20" cy="24" r="1.9" fill="#FFC22E" />
      <circle cx="28" cy="24" r="1.9" fill="#FFC22E" />
      <circle cx="24" cy="15" r="1.7" fill="#4BA0F0" />
      <circle cx="24" cy="33" r="1.7" fill="#4BA0F0" />
    </>
  ),
  dosLunas: (
    <>
      <circle cx="18" cy="20" r="10.5" fill="#F3EBD6" />
      <circle cx="14.5" cy="17" r="2.5" fill="#D2C6A6" />
      <circle cx="21.5" cy="24" r="2" fill="#D2C6A6" />
      <circle cx="21" cy="14.5" r="1.3" fill="#D2C6A6" />
      <circle cx="33.5" cy="32" r="7.5" fill="#BFC6E8" />
      <circle cx="31.5" cy="30.5" r="1.8" fill="#959DC8" />
      <circle cx="36" cy="34.5" r="1.4" fill="#959DC8" />
    </>
  ),
  estrellasGemelas: (
    <>
      {estrella(17, 20, 1, '#FFC22E')}
      {estrella(32.5, 30, 1, '#FF8FB4')}
      <path d="M14.5 19.2v1.2M19.5 19.2v1.2M30 29.2v1.2M35 29.2v1.2" stroke="#23264A" strokeWidth="1.6" strokeLinecap="round" />
    </>
  ),
  astronautas: (
    <>
      {casco(16, 20, '#4BA0F0')}
      {casco(32.5, 24, '#E0601B')}
    </>
  ),
  marte: (
    <>
      <circle cx="24" cy="24" r="15" fill="#D9623B" />
      <circle cx="18.5" cy="19.5" r="3.2" fill="#B34A28" />
      <circle cx="29" cy="28.5" r="4.2" fill="#B34A28" />
      <circle cx="28.5" cy="15.5" r="1.7" fill="#B34A28" />
      <circle cx="19" cy="31" r="1.8" fill="#B34A28" />
    </>
  ),
  saturno: (
    <g transform="rotate(-18 24 24)">
      <path d="M5.5 24a18.5 5.5 0 0 1 37 0" stroke="#F6E6D0" strokeWidth="3" fill="none" />
      <circle cx="24" cy="24" r="11" fill="#E8C27A" />
      <path d="M14 19.5h20M13.5 27.5h21" stroke="#CF9A4A" strokeWidth="2.2" />
      <path d="M5.5 24a18.5 5.5 0 0 0 37 0" stroke="#F6E6D0" strokeWidth="3" fill="none" />
    </g>
  ),
  galaxia: (
    <g transform="rotate(-25 24 24)" fill="none" strokeLinecap="round">
      <path d="M24 24c4-5 12-3 11.5 3S25 36 16.5 32.5 6.5 19 14 14" stroke="#B79CFF" strokeWidth="3.5" />
      <path d="M24 24c-4 5-12 3-11.5-3S23 12 31.5 15.5 41.5 29 34 34" stroke="#FF8FB4" strokeWidth="3.5" />
      <circle cx="24" cy="24" r="4.5" fill="#FFF3CF" />
    </g>
  ),
  meteorito: (
    <>
      <path d="M27 21L41 9M31 27l9-6M21 17l9-9" stroke="#FFC22E" strokeWidth="3" strokeLinecap="round" />
      <path d="M12 21l7-4 8 2 4 7-2 8-8 5-8-3-4-7z" fill="#A98A72" stroke="#A98A72" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="17" cy="25" r="2.8" fill="#7C614D" />
      <circle cx="24" cy="31" r="2.2" fill="#7C614D" />
      <circle cx="24" cy="22.5" r="1.5" fill="#7C614D" />
    </>
  ),
  cometa: (
    <>
      <path d="M11 27C16 18 28 10 42 9 36 17 32 30 21 37z" fill="#4BA0F0" />
      <path d="M13 29c5-7 13-13 23-15-5 7-9 16-16 20z" fill="#BFE0FF" />
      <circle cx="16" cy="32" r="7.5" fill="#fff" />
    </>
  ),
  neptuno: (
    <>
      <circle cx="24" cy="24" r="15" fill="#3F63E0" />
      <path d="M10.5 19c8-2 15 3 27.5-1M9.5 28c9-3 17 3 28.5-1" stroke="#7F9CF7" strokeWidth="2.5" strokeLinecap="round" fill="none" />
      <ellipse cx="29" cy="23.5" rx="4" ry="2.3" fill="#2A45AE" />
    </>
  ),
  constelacion: (
    <>
      <path d="M8.5 30.5L17 20l9.5 5.5L34 13.5l6.5 9M26.5 25.5L31 37" stroke="#8FA0E8" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      {estrella(8.5, 30.5, 0.3, '#fff')}
      {estrella(17, 20, 0.42, '#FFC22E')}
      {estrella(26.5, 25.5, 0.34, '#fff')}
      {estrella(34, 13.5, 0.46, '#FFC22E')}
      {estrella(40.5, 22.5, 0.26, '#fff')}
      {estrella(31, 37, 0.38, '#FF8FB4')}
    </>
  ),
  eclipse: (
    <>
      <circle cx="24" cy="24" r="17.5" fill="#FFC22E" opacity="0.28" />
      <circle cx="24" cy="24" r="14.5" fill="#FFC22E" />
      <circle cx="24" cy="24" r="12.3" fill="#3A3E6B" />
      <circle cx="19.5" cy="21" r="2.4" fill="#4C5183" />
      <circle cx="27" cy="28.5" r="3" fill="#4C5183" />
      <circle cx="33.6" cy="14.4" r="3.2" fill="#FFF3CF" />
    </>
  ),
  nebulosa: (
    <>
      <path d="M8 27c-1-7 5-9 9-8 1-7 11-9 15-3 7-1 11 6 7 11 0 7-8 9-12 6-5 5-13 3-13-2-3 0-6-1-6-4z" fill="#8E5BD6" />
      <path d="M13 27c0-4 4-6 7-4 2-5 9-5 11 0 4 0 5 5 2 7-3 3-7 2-9 0-3 3-11 2-11-3z" fill="#FF8FB4" />
      <ellipse cx="23.5" cy="26.5" rx="5" ry="3" fill="#FFD9E6" />
      {estrella(16, 13, 0.3, '#fff')}
      {estrella(35, 36, 0.36, '#FFC22E')}
      {estrella(24, 26.3, 0.24, '#FFC22E')}
    </>
  ),
  // Gira tumbado: el anillo y las franjas van de arriba abajo.
  urano: (
    <g transform="rotate(14 24 24)" fill="none">
      <path d="M24 5a5.5 19 0 0 0 0 38" stroke="#DDE1F2" strokeWidth="2" />
      <circle cx="24" cy="24" r="12.5" fill="#7FD6DC" />
      <path d="M17.5 14.5c-1.6 6-1.6 13 0 19M31 14.5c1.6 6 1.6 13 0 19" stroke="#54B4C0" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M24 5a5.5 19 0 0 1 0 38" stroke="#fff" strokeWidth="2.2" />
    </g>
  ),
  // Giran uno alrededor del otro, como dos pesos en una balanza.
  pluton: (
    <>
      <ellipse cx="24" cy="24.5" rx="18.5" ry="8" fill="none" stroke="#8FA0E8" strokeWidth="1.6" strokeDasharray="2.5 3" />
      <circle cx="17" cy="22" r="10.5" fill="#D8A878" />
      <path d="M18 29.5c-6-3.5-7.5-7-5.5-9.3 1.7-1.9 4.3-1.2 5.5 1 1.2-2.2 3.8-2.9 5.5-1 2 2.3.5 5.8-5.5 9.3z" fill="#FFF3E2" />
      <circle cx="37" cy="28" r="5.5" fill="#B9BFDD" />
      <path d="M32.6 24.7a5.5 5.5 0 0 1 8.8 0c-2.6 1.3-6.2 1.3-8.8 0z" fill="#A0665A" />
    </>
  ),
  libra: (
    <>
      <path
        d="M24 9.5L10.5 18h27zM24 9.5V18M10.5 18L9 31M37.5 18L39 31M4.5 31.5a4.8 4.2 0 0 0 9 0zM34.5 31.5a4.8 4.2 0 0 0 9 0z"
        stroke="#8FA0E8"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {estrella(24, 9.5, 0.44, '#FFC22E')}
      {estrella(10.5, 18, 0.36, '#fff')}
      {estrella(37.5, 18, 0.36, '#fff')}
      {estrella(9, 31, 0.4, '#FFC22E')}
      {estrella(39, 31, 0.4, '#FF8FB4')}
      {estrella(24, 38, 0.26, '#fff')}
    </>
  ),
  // La misma figura en pequeño y en grande. En la menor, la estrella de la punta es la que señala el norte.
  osaMenor: (
    <>
      <path d="M36.5 10.5L31 15.5l-4.5 5.5-3.5 5.5-8 3.5 3.5 8 9-4-4.5-7.5" stroke="#8FA0E8" strokeWidth="1.8" strokeLinejoin="round" fill="none" />
      {estrella(36.5, 10.5, 0.52, '#FFC22E')}
      {estrella(31, 15.5, 0.24, '#fff')}
      {estrella(26.5, 21, 0.24, '#fff')}
      {estrella(23, 26.5, 0.26, '#fff')}
      {estrella(15, 30, 0.36, '#FF8FB4')}
      {estrella(18.5, 38, 0.3, '#fff')}
      {estrella(27.5, 34, 0.24, '#fff')}
    </>
  ),
  osaMayor: (
    <>
      <path d="M5.5 21.5l7.5-6 7 3.5 7.5 3.5 2.5 9.5 11.5-1.5 1-12-15 4" stroke="#8FA0E8" strokeWidth="1.8" strokeLinejoin="round" fill="none" />
      {estrella(5.5, 21.5, 0.36, '#fff')}
      {estrella(13, 15.5, 0.38, '#FFC22E')}
      {estrella(20, 19, 0.38, '#fff')}
      {estrella(27.5, 22.5, 0.3, '#fff')}
      {estrella(30, 32, 0.36, '#fff')}
      {estrella(41.5, 30.5, 0.38, '#fff')}
      {estrella(42.5, 18.5, 0.42, '#FFC22E')}
    </>
  ),
  // A su lado, una estrella como el Sol.
  giganteRoja: (
    <>
      <circle cx="21" cy="25" r="16.5" fill="#FF7A4D" opacity="0.3" />
      <circle cx="21" cy="25" r="14" fill="#E5482D" />
      <path d="M11 20c3-4 7-6 11-6M27 35.5c3-1.4 5-3.6 6-6.5" stroke="#FF9A6B" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <ellipse cx="17" cy="28" rx="4" ry="2.6" fill="#C43520" />
      <ellipse cx="26" cy="22" rx="2.8" ry="1.9" fill="#C43520" />
      <circle cx="40.5" cy="13" r="2.4" fill="#FFC22E" />
    </>
  ),
  // Escucha el espacio, plantada en la Luna.
  antena: (
    <>
      <path d="M4.5 35.5c9-3 30-3 39 0a21.7 21.7 0 0 1-39 0z" fill="#BFC6E8" />
      <path d="M22.5 26L16 37.5M22.5 26l6.5 11.5" stroke="#8A90B5" strokeWidth="2.8" strokeLinecap="round" />
      <g transform="rotate(38 23 22)">
        <path d="M9.5 18a13.5 10 0 0 0 27 0z" fill="#DDE1F2" />
        <path d="M23 18V9.5" stroke="#8A90B5" strokeWidth="2" />
        <ellipse cx="23" cy="18" rx="13.5" ry="3.4" fill="#fff" />
        <circle cx="23" cy="8.5" r="2.5" fill="#E0601B" />
      </g>
      <path d="M36.5 7.5a7 7 0 0 1 4.5 6M34.5 11.5a3.4 3.4 0 0 1 2.4 3.2" stroke="#FFC22E" strokeWidth="2.2" strokeLinecap="round" fill="none" />
    </>
  ),
  vehiculoLunar: (
    <>
      <path d="M4.5 34.5c9-2.5 30-2.5 39 0a21.7 21.7 0 0 1-39 0z" fill="#BFC6E8" />
      <ellipse cx="24" cy="39.5" rx="4" ry="1.6" fill="#959DC8" />
      <path d="M35 25l1.8-10.5" stroke="#8A90B5" strokeWidth="2" />
      <path d="M31 11.8a6 4 12 0 0 11 2.4z" fill="#FFC22E" />
      <g transform="translate(20.5 15.5) scale(0.62)">{casco(0, 0, '#4BA0F0')}</g>
      <path d="M12 18v8h15" stroke="#E0601B" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M31 27l-2.5-7" stroke="#DDE1F2" strokeWidth="2" strokeLinecap="round" />
      <rect x="7" y="26" width="34" height="4" rx="2" fill="#DDE1F2" />
      <g fill="#23264A" stroke="#fff" strokeWidth="2.6">
        <circle cx="13" cy="32" r="4.6" />
        <circle cx="35" cy="32" r="4.6" />
      </g>
    </>
  ),
  // El mismo de la máquina, contento.
  robot: (
    <>
      <path d="M24 13V8" stroke="#DDE1F2" strokeWidth="2.4" />
      <circle cx="24" cy="7.5" r="2.6" fill="#FFC22E" />
      <path d="M8.5 20v6M39.5 20v6" stroke="#8A90B5" strokeWidth="3" strokeLinecap="round" />
      <rect x="10.5" y="12" width="27" height="20" rx="6.5" fill="#8FA0E8" />
      <rect x="14" y="16" width="20" height="12.5" rx="5" fill="#fff" />
      <circle cx="19.5" cy="20.8" r="1.9" fill="#23264A" />
      <circle cx="28.5" cy="20.8" r="1.9" fill="#23264A" />
      <path d="M20.5 24.3c1.8 2 5.2 2 7 0" stroke="#23264A" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      <path d="M14.5 42.5V38a3.5 3.5 0 0 1 3.5-3.5h12a3.5 3.5 0 0 1 3.5 3.5v4.5a21.7 21.7 0 0 1-19 0z" fill="#8FA0E8" />
      <circle cx="24" cy="39" r="2" fill="#FFC22E" />
    </>
  ),
  estrellaFugaz: (
    <>
      <path d="M8.5 38l12-12M8 28.5l8.5-7M18 41l8-9.5" stroke="#FFE08A" strokeWidth="2.6" strokeLinecap="round" />
      {estrella(30, 18, 1.1, '#FFC22E')}
    </>
  ),
  venus: planeta('venus'),
  tierra: planeta('tierra'),
  jupiter: planeta('jupiter'),
  bandera: (
    <>
      <path d="M4.5 33.5c9-4 30-4 39 0a21.7 21.7 0 0 1-39 0z" fill="#BFC6E8" />
      <ellipse cx="15" cy="37" rx="3.2" ry="1.5" fill="#959DC8" />
      <ellipse cx="32" cy="38.5" rx="4" ry="1.7" fill="#959DC8" />
      <path d="M19 34V9.5" stroke="#DDE1F2" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M20 10h17l-4.5 6 4.5 6H20z" fill="#E0601B" />
      {estrella(26, 16, 0.38, '#FFF3CF')}
    </>
  ),
  explorador: (
    <>
      <path d="M5 35.5c10-1.5 28-1.5 38 0a21.7 21.7 0 0 1-38 0z" fill="#D9623B" />
      <path d="M31 21v-8" stroke="#8A90B5" strokeWidth="2.4" />
      <rect x="26.5" y="8" width="10" height="6.5" rx="2" fill="#fff" />
      <circle cx="33.5" cy="11.2" r="1.8" fill="#23264A" />
      <rect x="9.5" y="15.5" width="15" height="3.6" rx="1" fill="#4BA0F0" />
      <path d="M17 19v3" stroke="#8A90B5" strokeWidth="2.4" />
      <rect x="11" y="21.5" width="26" height="8.5" rx="2.5" fill="#DDE1F2" />
      <path d="M16 25.7h8" stroke="#E0601B" strokeWidth="2.2" strokeLinecap="round" />
      <g fill="#fff" stroke="#5B5F86" strokeWidth="2.6">
        <circle cx="13.5" cy="33" r="3.2" />
        <circle cx="24" cy="33" r="3.2" />
        <circle cx="34.5" cy="33" r="3.2" />
      </g>
    </>
  ),
  baseLunar: (
    <>
      <path d="M4.5 33.5c9-3 30-3 39 0a21.7 21.7 0 0 1-39 0z" fill="#BFC6E8" />
      <path d="M36.5 25v-9" stroke="#8A90B5" strokeWidth="2" />
      <circle cx="36.5" cy="14.5" r="2" fill="#E0601B" />
      <path d="M29.5 34a6.8 6.8 0 0 1 13.2 0z" fill="#DDE1F2" />
      <path d="M8 34a12.5 12.5 0 0 1 25 0z" fill="#fff" />
      <path d="M17.5 34v-4.5a3 3 0 0 1 6 0V34z" fill="#4BA0F0" />
      <circle cx="14" cy="28.5" r="1.8" fill="#FFC22E" />
      <circle cx="27" cy="28.5" r="1.8" fill="#FFC22E" />
      {estrella(14, 13, 0.34, '#FFC22E')}
    </>
  ),
  sol: (
    <>
      <path
        d="M24 5.5v6M24 36.5v6M5.5 24h6M36.5 24h6M10.9 10.9l4.3 4.3M32.8 32.8l4.3 4.3M37.1 10.9l-4.3 4.3M15.2 32.8l-4.3 4.3"
        stroke="#FFC22E"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <circle cx="24" cy="24" r="10" fill="#FFC22E" />
      <path d="M20.5 22v1M27.5 22v1M20 26.5c2 2.5 6 2.5 8 0" stroke="#A86F00" strokeWidth="1.8" strokeLinecap="round" fill="none" />
    </>
  ),
  luna: (
    <>
      <path d="M29 9.5A15 15 0 1 0 38.5 29 12.5 12.5 0 0 1 29 9.5z" fill="#F3EBD6" />
      {estrella(35, 16, 0.36, '#FFC22E')}
    </>
  ),
  telescopio: (
    <>
      <path d="M24 27l-8 13M24 27l8 13M24 27v12" stroke="#8A90B5" strokeWidth="2.6" strokeLinecap="round" />
      <g transform="rotate(-28 24 23)">
        <rect x="9" y="19.5" width="9" height="7" rx="1.5" fill="#8A90B5" />
        <rect x="16" y="18" width="14" height="10" rx="1.5" fill="#DDE1F2" />
        <rect x="28.5" y="16" width="10" height="14" rx="2" fill="#E0601B" />
      </g>
      {estrella(37, 9.5, 0.3, '#FFC22E')}
    </>
  ),
  platillo: (
    <>
      <path d="M18 29l-5 11h22l-5-11z" fill="#FFE08A" opacity="0.55" />
      <path d="M15.5 22a8.5 9.5 0 0 1 17 0z" fill="#9BE3C1" />
      <circle cx="21.5" cy="18.5" r="1.3" fill="#23264A" />
      <circle cx="26.5" cy="18.5" r="1.3" fill="#23264A" />
      <ellipse cx="24" cy="25" rx="17" ry="6" fill="#B9BFDD" />
      <circle cx="13" cy="25" r="1.8" fill="#FFC22E" />
      <circle cx="20.3" cy="27" r="1.8" fill="#FF8FB4" />
      <circle cx="27.7" cy="27" r="1.8" fill="#4BA0F0" />
      <circle cx="35" cy="25" r="1.8" fill="#FFC22E" />
    </>
  ),
};

/** Una pegatina, tan grande como la letra. Es decorativa: su nombre va siempre al lado. */
export function Pegatina({ id, falta = false }: { id: IdPegatina; falta?: boolean }) {
  return (
    <svg className={falta ? `${css.pegatina} ${css.falta}` : css.pegatina} viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="24" fill="#fff" />
      <circle cx="24" cy="24" r="22.5" fill="#23264A" />
      <path d="M12 9.5h.01M38.5 38h.01M8 33h.01M41 19h.01" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
      {DIBUJOS[id]}
    </svg>
  );
}
