import { type Nino, NOMBRES } from '../../progreso/ninosLocal';
import { Retrato } from '../ninos/Retrato';
import css from './FichasNinos.module.css';

interface Props {
  ninos: readonly Nino[];
  visto: number;
  onVer: (id: number) => void;
  onGestionar: () => void;
}

/** De quién es lo que se lee. Con un solo niño, únicamente la entrada para añadir a otro. */
export function FichasNinos({ ninos, visto, onVer, onGestionar }: Props) {
  if (ninos.length === 1) {
    return (
      <div className={`${css.fichas} ${css.sola}`}>
        <button className={css.ficha} onClick={onGestionar}>
          ¿Juega alguien más?
        </button>
      </div>
    );
  }

  return (
    <nav className={css.fichas} aria-label="De quién es">
      {ninos.map(({ id, dibujo }) => (
        <button key={id} className={`${css.ficha} ${css.conRetrato}`} aria-pressed={id === visto} onClick={() => onVer(id)}>
          <Retrato dibujo={dibujo} /> {NOMBRES[dibujo]}
        </button>
      ))}
      <button className={css.ficha} onClick={onGestionar}>
        Cambiar o añadir
      </button>
    </nav>
  );
}
