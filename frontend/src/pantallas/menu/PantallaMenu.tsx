import type { CSSProperties } from 'react';
import type { TipoReto } from '../../api/contratos';
import { leerProgreso } from '../../progreso/progresoLocal';
import { COLOR_FUGAZ, RETOS } from '../../progreso/retos';
import css from './PantallaMenu.module.css';

interface Props {
  onElegir: (reto: TipoReto) => void;
  onFugaz: () => void;
}

export function PantallaMenu({ onElegir, onFugaz }: Props) {
  return (
    <main className={css.menu}>
      <h1 className={css.titulo}>¿Qué practicamos hoy?</h1>

      <div className={css.rejilla}>
        {RETOS.map((reto) => {
          const { nivel } = leerProgreso(reto.id);
          return (
            <button
              key={reto.id}
              className={css.tarjeta}
              style={{ '--color': reto.color } as CSSProperties}
              onClick={() => onElegir(reto.id)}
            >
              <span className={css.ejemplo}>{reto.ejemplo}</span>
              <span className={css.nombre}>{reto.titulo}</span>
              <span className={css.nivel} aria-label={`Nivel ${nivel} de 5`}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <span key={n} className={n <= nivel ? css.puntoLleno : css.punto} />
                ))}
              </span>
            </button>
          );
        })}
      </div>

      <button className={css.fugaz} style={{ '--color': COLOR_FUGAZ } as CSSProperties} onClick={onFugaz}>
        <span className={css.fugazIcono} aria-hidden="true">
          ⚡
        </span>
        <span className={css.fugazTexto}>
          <strong>Números fugaces</strong>
          <span>Suma los números antes de que se escapen</span>
        </span>
        {/* Tres números cada vez más tenues: la idea del juego de un vistazo. */}
        <span className={css.fugazBurbujas} aria-hidden="true">
          <span>3</span>
          <span>7</span>
          <span>5</span>
        </span>
      </button>
    </main>
  );
}
