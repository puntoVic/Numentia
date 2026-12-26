import css from './PantallaJuego.module.css';

/** Al subir de nivel, un momento y sin parar el juego. */
export function Celebracion({ nivel }: { nivel: number | null }) {
  return nivel === null ? null : (
    <div className={css.celebracion} role="status">
      ⭐ ¡Subes al nivel {nivel}! ⭐
    </div>
  );
}
