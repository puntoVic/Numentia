import type { Punto } from '../../juego/ayudas';
import css from './AyudaVisual.module.css';
import { MarcoDiez } from './MarcoDiez';

interface Props {
  marcos: Punto[][];
  tenue: boolean;
  /** Para lectores de pantalla. */
  descripcion?: string;
}

/** El problema dibujado antes de responder. Aparece de golpe: el tiempo de respuesta ya está corriendo. */
export function ApoyoVisual({ marcos, tenue, descripcion = 'El problema dibujado con puntos' }: Props) {
  return (
    <div className={`${css.marcos} ${tenue ? css.tenue : ''}`} role="img" aria-label={descripcion}>
      {marcos.map((marco, i) => (
        <MarcoDiez key={i} huecos={marco.map((punto) => ({ punto }))} />
      ))}
    </div>
  );
}
