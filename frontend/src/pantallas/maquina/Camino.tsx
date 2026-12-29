import type { CSSProperties } from 'react';
import type { Camino } from '../../juego/maquina';
import css from './Camino.module.css';

/** Lo que mide una casilla en el dibujo, y a qué altura empieza la fila. */
const CASILLA = 40;
const ARRIBA = 34;

/** La fila de números, con los saltos de lo que se sabía a lo que faltaba. La cuenta ya está escrita arriba. */
export function FilaDeNumeros({ camino: { paradas, casillas, saltos } }: { camino: Camino }) {
  const desde = paradas[0]!;
  const hasta = paradas[paradas.length - 1]!;
  const sentido = Math.sign(hasta - desde);
  // Con más casillas el dibujo se ve más pequeño: la letra crece para que se lea igual.
  const letra = Math.max(18, casillas.length * 2.4);
  const centro = (n: number) => (n - casillas[0]! + 0.5) * CASILLA;

  return (
    <svg
      className={css.fila}
      style={{ '--casillas': casillas.length } as CSSProperties}
      viewBox={`0 ${-letra} ${casillas.length * CASILLA} ${ARRIBA + CASILLA + letra}`}
      aria-hidden="true"
    >
      {casillas.map((n) => (
        <g key={n} className={n === hasta ? css.llegada : n === desde ? css.salida : css.casilla}>
          <rect x={centro(n) - CASILLA / 2 + 1.5} y={ARRIBA} width={CASILLA - 3} height={CASILLA - 4} rx="8" />
          <text x={centro(n)} y={ARRIBA + 25}>
            {n}
          </text>
        </g>
      ))}
      {saltos.map((salto, i) => (
        <Salto key={i} de={centro(paradas[i]!)} a={centro(paradas[i + 1]!)} sentido={sentido} texto={salto} letra={letra} />
      ))}
    </svg>
  );
}

function Salto({ de, a, sentido, texto, letra }: { de: number; a: number; sentido: number; texto: string | null; letra: number }) {
  const alto = Math.min(30, 14 + Math.abs(a - de) * 0.12);
  const medio = (de + a) / 2;
  return (
    <g className={css.salto}>
      <path d={`M${de + sentido * 3} ${ARRIBA - 3} Q${medio} ${ARRIBA - 2 * alto} ${a - sentido * 4} ${ARRIBA - 6}`} />
      <path d={`M${a - sentido * 11} ${ARRIBA - 13} L${a - sentido * 3} ${ARRIBA - 4} L${a - sentido * 13} ${ARRIBA - 3}`} />
      {texto && (
        <text x={medio} y={ARRIBA - alto - 5} fontSize={letra}>
          {texto}
        </text>
      )}
    </g>
  );
}

/** El doble no se recorre: son dos filas iguales. */
export const DosFilas = ({ cuantos }: { cuantos: number }) => (
  <div className={css.dosFilas} aria-hidden="true">
    {[0, 1].map((fila) => (
      <div key={fila}>
        {Array.from({ length: cuantos }, (_, i) => (
          <span key={i} />
        ))}
      </div>
    ))}
  </div>
);
