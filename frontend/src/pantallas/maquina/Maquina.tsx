import type { CSSProperties } from 'react';
import { describirMaquina, enCorto, type Fila, type Montaje } from '../../juego/maquina';
import type { Fase } from '../../juego/segundoIntento';
import css from './Maquina.module.css';

interface Props {
  montaje: Montaje;
  fase: Fase;
  entrada: string;
  /** Lo que contestó la primera vez: se queda a la vista hasta que vuelve a teclear. */
  primera: number;
}

/** Cada fila es un número que pasa por la máquina: entra por la izquierda y sale por la derecha. */
export function Maquina({ montaje, fase, entrada, primera }: Props) {
  const { regla, ejemplos, pregunta, falta } = montaje;
  const abierta = fase !== 'pregunta';
  const resuelta = fase === 'acierto' || fase === 'ayuda';
  const anteriores = fase === 'ayuda' ? [] : ejemplos;

  const casilla = () => {
    const mal = fase === 'otraVez' && entrada === '';
    const clase = resuelta ? css.bien : mal ? css.mal : '';
    return (
      <span className={`${css.bola} ${css.falta} ${clase}`}>
        {resuelta ? pregunta[falta] : entrada || (mal ? primera : <span className={css.cursor} />)}
      </span>
    );
  };

  const filas = [
    ...anteriores.map((fila, i) => ({ fila, clave: `ejemplo-${i}`, hueco: null })),
    { fila: pregunta, clave: 'pregunta', hueco: falta },
  ].map(({ fila, clave, hueco }, i) => {
    const lugar = { gridRow: i + 2, '--orden': i } as CSSProperties;
    const lado = (cual: keyof Fila) => (
      <span key={`${clave}-${cual}`} className={`${css.lado} ${css[cual]}`} style={lugar}>
        {cual === hueco ? casilla() : <span className={css.bola}>{fila[cual]}</span>}
      </span>
    );
    return [
      lado('entra'),
      <span key={clave} className={css.paso} style={lugar}>
        <span className={`${css.ventana} ${abierta ? css.abierta : ''} ${abierta && regla === 'doble' ? css.palabra : ''}`}>
          {abierta ? enCorto(regla) : <Engranaje />}
        </span>
      </span>,
      lado('sale'),
    ];
  });

  return (
    <div className={css.maquina} style={{ '--filas': filas.length } as CSSProperties} role="img" aria-label={describirMaquina(montaje)}>
      <span className={css.foco} />
      <span className={css.caja} />
      <Cara contenta={resuelta} />
      <span className={`${css.titulo} ${css.entra}`}>Entra</span>
      <span className={`${css.titulo} ${css.sale}`}>Sale</span>
      {filas}
    </div>
  );
}

const Cara = ({ contenta }: { contenta: boolean }) => (
  <svg className={css.cara} viewBox="0 0 90 60">
    <path d="M45 14V4" stroke="var(--color)" strokeWidth="5" />
    <circle cx="45" cy="1" r="6" fill="var(--oro)" />
    <rect x="12" y="19" width="66" height="35" rx="14" fill="#fff" />
    <g className={css.ojos} fill="var(--tinta)">
      <circle cx="31" cy="33" r="5" />
      <circle cx="59" cy="33" r="5" />
    </g>
    <path d={contenta ? 'M34 41 Q45 53 56 41' : 'M38 45 H52'} fill="none" stroke="var(--tinta)" strokeWidth="4" strokeLinecap="round" />
  </svg>
);

const DIENTES = [0, 45, 90, 135, 180, 225, 270, 315];

const Engranaje = () => (
  <svg viewBox="0 0 40 40">
    {DIENTES.map((giro) => (
      <rect key={giro} x="16.5" y="1" width="7" height="9" rx="2" transform={`rotate(${giro} 20 20)`} />
    ))}
    <path fillRule="evenodd" d="M20 7a13 13 0 1 0 0 26 13 13 0 0 0 0-26zm0 8a5 5 0 1 1 0 10 5 5 0 0 1 0-10z" />
  </svg>
);
