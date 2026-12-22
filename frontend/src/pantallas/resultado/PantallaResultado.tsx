import type { CSSProperties, ReactNode } from 'react';
import type { Resumen } from '../../juego/juego';
import css from './PantallaResultado.module.css';

const TITULOS = { 3: '¡Increíble!', 2: '¡Muy bien!', 1: '¡Buen trabajo!' } as const;

/** El tercer dato depende del modo: tiempo por problema en los retos, números y velocidad en «Números fugaces». */
export interface DatoResultado {
  valor: ReactNode;
  etiqueta: string;
}

interface Props {
  color: string;
  resumen: Resumen;
  tercerDato: DatoResultado;
  onOtraVez: () => void;
  onMenu: () => void;
}

export function PantallaResultado({ color, resumen, tercerDato, onOtraVez, onMenu }: Props) {
  return (
    <main className={css.resultado} style={{ '--color': color } as CSSProperties}>
      <div className={css.estrellas} aria-label={`${resumen.estrellas} estrellas de 3`}>
        {[1, 2, 3].map((n) => (
          <Estrella key={n} llena={n <= resumen.estrellas} retraso={n * 180} />
        ))}
      </div>

      <h1 className={css.titulo}>{TITULOS[resumen.estrellas]}</h1>

      <ul className={css.datos}>
        <li>
          <strong>
            {resumen.aciertos}/{resumen.total}
          </strong>
          aciertos
        </li>
        <li>
          <strong>{resumen.rachaMaxima}</strong>
          seguidos
        </li>
        <li>
          <strong>{tercerDato.valor}</strong>
          {tercerDato.etiqueta}
        </li>
      </ul>

      <div className={css.botones}>
        <button className="boton" onClick={onMenu}>
          Otro reto
        </button>
        <button className="boton boton-principal" onClick={onOtraVez}>
          ¡Otra vez!
        </button>
      </div>
    </main>
  );
}

function Estrella({ llena, retraso }: { llena: boolean; retraso: number }) {
  return (
    <svg viewBox="0 0 24 24" className={llena ? css.estrellaLlena : css.estrellaVacia} style={{ animationDelay: `${retraso}ms` }}>
      <path d="M12 2.6l2.9 6 6.5.8-4.8 4.5 1.2 6.5L12 17.3l-5.8 3.1 1.2-6.5L2.6 9.4l6.5-.8z" strokeLinejoin="round" />
    </svg>
  );
}
