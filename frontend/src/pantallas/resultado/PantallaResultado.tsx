import type { CSSProperties, ReactNode } from 'react';
import type { Resumen } from '../../juego/juego';
import { type IdPegatina, infoPegatina } from '../../progreso/pegatinas';
import { Pegatina } from '../album/Pegatina';
import css from './PantallaResultado.module.css';

const TITULOS = { 3: '¡Increíble!', 2: '¡Muy bien!', 1: '¡Buen trabajo!' } as const;

export interface DatoResultado {
  valor: ReactNode;
  etiqueta: string;
  /** Un récord recién superado. */
  destacado?: boolean;
}

interface Props {
  color: string;
  /** Si no se indica, depende de las estrellas. */
  titulo?: string;
  resumen: Resumen;
  /** Los que acompañan a los aciertos: dependen del modo de juego. */
  datos: readonly DatoResultado[];
  /** Las pegatinas ganadas en esta partida. */
  pegatinas: readonly IdPegatina[];
  /** Lo que viene después, si no se puede repetir. */
  despues?: string;
  onOtraVez?: () => void;
  onMenu: () => void;
}

export function PantallaResultado({ color, titulo, resumen, datos, pegatinas, despues, onOtraVez, onMenu }: Props) {
  return (
    <main className={css.resultado} style={{ '--color': color } as CSSProperties}>
      <div className={css.estrellas} aria-label={`${resumen.estrellas} estrellas de 3`}>
        {[1, 2, 3].map((n) => (
          <Estrella key={n} llena={n <= resumen.estrellas} retraso={n * 180} />
        ))}
      </div>

      <h1 className={css.titulo}>{titulo ?? TITULOS[resumen.estrellas]}</h1>

      <div className={css.premios}>
        <ul className={css.datos}>
          {[{ valor: `${resumen.aciertos}/${resumen.total}`, etiqueta: 'aciertos' }, ...datos].map((dato: DatoResultado) => (
            <li key={dato.etiqueta} className={dato.destacado ? css.destacado : undefined}>
              <strong>{dato.valor}</strong>
              {dato.etiqueta}
            </li>
          ))}
        </ul>

        {pegatinas.length > 0 && (
          <section className={css.pegatinas}>
            <h2>{pegatinas.length === 1 ? '¡Pegatina nueva!' : '¡Pegatinas nuevas!'}</h2>
            <ul>
              {pegatinas.map((id) => (
                <li key={id}>
                  <span className={css.dibujo}>
                    <Pegatina id={id} />
                  </span>
                  {infoPegatina(id).nombre}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {despues && <p className={css.despues}>{despues}</p>}

      <div className={css.botones}>
        <button className={onOtraVez ? 'boton' : 'boton boton-principal'} onClick={onMenu}>
          {onOtraVez ? 'Otro reto' : 'Volver al menú'}
        </button>
        {onOtraVez && (
          <button className="boton boton-principal" onClick={onOtraVez}>
            ¡Otra vez!
          </button>
        )}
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
