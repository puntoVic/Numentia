import { type CSSProperties, type ReactNode, useEffect } from 'react';
import type { Respuesta } from '../../juego/juego';
import type { PartidaEnCurso } from '../../juego/usePartida';
import { usePantallaEncendida } from '../../juego/usePantallaEncendida';
import { juegoDe, JUEGOS } from '../../progreso/retos';
import { Barra } from './Barra';
import css from './PantallaJuego.module.css';

interface Props {
  partida: PartidaEnCurso;
  /** El de la barra y la espera mientras no hay problema: cada problema trae el color de su juego. */
  color: string;
  /** Arriba a la derecha: el nivel, o que es la misión. */
  insignia: ReactNode;
  /** Para los juegos que reparten la pantalla de otra manera. */
  claseCuerpo?: string;
  onSalir: () => void;
  onTerminar: (respuestas: readonly Respuesta[]) => void;
  /** Lo que sale por encima de la partida. */
  aviso?: ReactNode;
  children: ReactNode;
}

/** Lo que comparten todas las partidas de diez ejercicios: el color, la barra y el final. Lo de dentro lo pone cada juego. */
export function Partida({ partida, color, insignia, claseCuerpo = '', onSalir, onTerminar, aviso, children }: Props) {
  const { actual, terminada } = partida;
  const { respuestas } = partida.estado;
  usePantallaEncendida();

  useEffect(() => {
    if (terminada) {
      onTerminar(respuestas);
    }
  }, [terminada, respuestas, onTerminar]);

  return (
    <main className={css.pantalla} style={{ '--color': actual ? JUEGOS[juegoDe(actual.reto)].color : color } as CSSProperties}>
      <Barra respuestas={respuestas} insignia={insignia} onSalir={onSalir} />
      <section className={`${css.cuerpo} ${claseCuerpo}`}>{children}</section>
      {aviso}
    </main>
  );
}
