import type { CSSProperties } from 'react';
import type { TipoReto } from '../../api/contratos';
import { leerProgreso } from '../../progreso/progresoLocal';
import { RETOS } from '../../progreso/retos';
import css from './PantallaMenu.module.css';

interface Props {
  onElegir: (reto: TipoReto) => void;
}

export function PantallaMenu({ onElegir }: Props) {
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
    </main>
  );
}
