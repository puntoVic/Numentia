import type { CSSProperties } from 'react';
import { ALBUM, comoSeConsigue, type IdPegatina, type InfoPegatina, PEGATINAS } from '../../progreso/pegatinas';
import { Cabecera } from '../comun/Cabecera';
import css from './PantallaAlbum.module.css';
import { Pegatina } from './Pegatina';

interface Props {
  conseguidas: readonly IdPegatina[];
  /** Las que aún no había visto: se señalan esta vez. */
  nuevas: readonly IdPegatina[];
  onSalir: () => void;
}

/** Todas las pegatinas, por familias. Las que faltan también se ven, con lo que hay que hacer. */
export function PantallaAlbum({ conseguidas, nuevas, onSalir }: Props) {
  return (
    <main className={css.pantalla} style={{ '--color': 'var(--tinta)' } as CSSProperties}>
      <Cabecera onSalir={onSalir}>Mi álbum</Cabecera>
      <p className={css.cuenta}>
        Tienes {conseguidas.length} de {PEGATINAS.length} pegatinas
      </p>

      <div className={css.familias}>
        {ALBUM.map((familia) => (
          <section
            key={familia.titulo}
            className={css.familia}
            style={{ '--color': familia.color, '--cuantas': familia.pegatinas.length } as CSSProperties}
          >
            <h2 className={css.titulo}>{familia.titulo}</h2>
            <ul className={css.fila}>
              {familia.pegatinas.map((p) => (
                <Casilla key={p.id} pegatina={p} tiene={conseguidas.includes(p.id)} nueva={nuevas.includes(p.id)} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}

function Casilla({ pegatina, tiene, nueva }: { pegatina: InfoPegatina; tiene: boolean; nueva: boolean }) {
  return (
    <li className={`${css.casilla} ${nueva ? css.nueva : ''}`}>
      <span className={css.dibujo}>
        <Pegatina id={pegatina.id} falta={!tiene} />
      </span>
      {nueva && <span className={css.aviso}>¡Nueva!</span>}
      {tiene ? <strong>{pegatina.nombre}</strong> : <span className={css.pista}>{comoSeConsigue(pegatina.condicion)}</span>}
    </li>
  );
}
