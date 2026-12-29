import type { CSSProperties } from 'react';
import { DIBUJOS, mirando, type Nino, NOMBRES } from '../../progreso/ninosLocal';
import { leerRecompensas } from '../../progreso/recompensasLocal';
import { Cabecera } from '../comun/Cabecera';
import { Retrato } from '../ninos/Retrato';
import { loConseguido } from './loConseguido';
import css from './PantallaNinos.module.css';

interface Props {
  ninos: readonly Nino[];
  onDibujo: (nino: Nino) => void;
  onQuitar: (nino: Nino) => void;
  onAnadir: () => void;
  onSalir: () => void;
}

/** Quiénes juegan en esta tablet. */
export function PantallaNinos({ ninos, onDibujo, onQuitar, onAnadir, onSalir }: Props) {
  return (
    <main className={css.pantalla} style={{ '--color': 'var(--tinta)' } as CSSProperties}>
      <Cabecera onSalir={onSalir} volver="Volver">
        Quién juega
      </Cabecera>
      <section className={css.lista}>
        <p>Cada uno tiene su nivel, su misión, su álbum y su vista para padres. No pedimos nombres: basta con un dibujo.</p>
        <ul>
          {ninos.map((nino) => {
            const nombre = NOMBRES[nino.dibujo];
            return (
              <li key={nino.id}>
                <Retrato dibujo={nino.dibujo} />
                <span className={css.quien}>
                  <strong>{nombre}</strong>
                  <small>{loConseguido(mirando(nino.id, leerRecompensas))}</small>
                </span>
                <button className={css.accion} onClick={() => onDibujo(nino)} aria-label={`Otro dibujo para ${nombre}`}>
                  Otro dibujo
                </button>
                {ninos.length > 1 && (
                  <button className={`${css.accion} ${css.quitar}`} onClick={() => onQuitar(nino)} aria-label={`Quitar a ${nombre}`}>
                    Quitar
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        {ninos.length < DIBUJOS.length && (
          <button className={`${css.accion} ${css.anadir}`} onClick={onAnadir}>
            + Añadir a alguien más
          </button>
        )}
      </section>
    </main>
  );
}
