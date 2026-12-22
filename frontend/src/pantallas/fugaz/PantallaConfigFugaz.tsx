import { type CSSProperties, useState } from 'react';
import { CANTIDAD_MAXIMA, CANTIDAD_MINIMA, type ConfigFugaz, VELOCIDADES } from '../../juego/fugaz';
import { COLOR_FUGAZ } from '../../progreso/retos';
import juego from '../juego/PantallaJuego.module.css';
import css from './PantallaConfigFugaz.module.css';
import { Planeta } from './Planeta';

const CANTIDADES = Array.from({ length: CANTIDAD_MAXIMA - CANTIDAD_MINIMA + 1 }, (_, i) => CANTIDAD_MINIMA + i);

interface Props {
  inicial: ConfigFugaz;
  onJugar: (config: ConfigFugaz) => void;
  onSalir: () => void;
}

/** Antes de jugar se elige la dificultad: cuántos números aparecen y cuánto dura cada uno. */
export function PantallaConfigFugaz({ inicial, onJugar, onSalir }: Props) {
  const [cantidad, setCantidad] = useState(inicial.cantidad);
  const [velocidad, setVelocidad] = useState(inicial.velocidad);

  return (
    <main className={css.config} style={{ '--color': COLOR_FUGAZ } as CSSProperties}>
      <header className={css.cabecera}>
        <button className={juego.salir} onClick={onSalir} aria-label="Volver al menú">
          ←
        </button>
        <h1 className={css.titulo}>⚡ Números fugaces</h1>
      </header>

      <section className={css.bloque}>
        <h2 className={css.pregunta}>¿Cuántos números?</h2>
        <div className={css.cantidades}>
          {CANTIDADES.map((n) => (
            <button
              key={n}
              className={n === cantidad ? css.elegida : css.cantidad}
              aria-pressed={n === cantidad}
              onClick={() => setCantidad(n)}
            >
              {n}
            </button>
          ))}
        </div>
      </section>

      <section className={css.bloque}>
        <h2 className={css.pregunta}>¿A qué velocidad?</h2>
        <div className={css.velocidades}>
          {VELOCIDADES.map((v) => (
            <button
              key={v.id}
              className={v.id === velocidad ? css.velocidadElegida : css.velocidad}
              aria-pressed={v.id === velocidad}
              onClick={() => setVelocidad(v.id)}
            >
              <span className={css.planeta}>
                <Planeta planeta={v.id} />
              </span>
              <strong>{v.nombre}</strong>
              <span className={css.segundos}>{v.duracionMs / 1000} s cada número</span>
              <span className={css.curiosidad}>Da una vuelta en {v.vuelta}</span>
            </button>
          ))}
        </div>
      </section>

      <button className={`boton boton-principal ${css.jugar}`} onClick={() => onJugar({ cantidad, velocidad })}>
        ¡A jugar!
      </button>
    </main>
  );
}
