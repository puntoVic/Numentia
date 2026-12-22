import css from './PuntosNivel.module.css';

const NIVELES = [1, 2, 3, 4, 5];

/** El nivel como cinco puntos: se entiende sin leer. */
export function PuntosNivel({ nivel }: { nivel: number }) {
  return (
    <span className={css.nivel} role="img" aria-label={`Nivel ${nivel} de ${NIVELES.length}`}>
      {NIVELES.map((n) => (
        <span key={n} className={n <= nivel ? css.puntoLleno : css.punto} />
      ))}
    </span>
  );
}
