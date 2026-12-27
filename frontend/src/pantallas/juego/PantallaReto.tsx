import { type CSSProperties, Fragment, type ReactNode, useEffect } from 'react';
import type { TipoReto } from '../../api/contratos';
import type { ProblemaEnCola, Respuesta } from '../../juego/juego';
import { useJuego } from '../../juego/useJuego';
import { usePantallaEncendida } from '../../juego/usePantallaEncendida';
import { juegoDe, JUEGOS } from '../../progreso/retos';
import { Barra } from './Barra';
import { Celebracion } from './Celebracion';
import css from './PantallaJuego.module.css';
import { SinProblema } from './SinProblema';

interface Props {
  reto: TipoReto;
  espera: string;
  claseCuerpo?: string;
  onSalir: () => void;
  onTerminar: (respuestas: readonly Respuesta[]) => void;
  /** El ejercicio que está en pantalla. Se monta uno nuevo cada vez: todo lo que guarde empieza de cero. */
  children: (juego: ReturnType<typeof useJuego>, actual: ProblemaEnCola) => ReactNode;
}

/** Lo que comparten los retos con pantalla propia: la barra, la espera, la subida de nivel y el final. */
export function PantallaReto({ reto, espera, claseCuerpo = '', onSalir, onTerminar, children }: Props) {
  const partida = useJuego(reto);
  const { estado, actual, terminada, nivel, celebrarNivel, reintentar } = partida;
  const { respuestas, feedback } = estado;
  usePantallaEncendida();

  useEffect(() => {
    if (terminada) {
      onTerminar(respuestas);
    }
  }, [terminada, respuestas, onTerminar]);

  return (
    <main className={css.pantalla} style={{ '--color': JUEGOS[juegoDe(reto)].color } as CSSProperties}>
      <Barra respuestas={respuestas} insignia={`Nivel ${nivel ?? actual?.nivel ?? '…'}`} onSalir={onSalir} />

      <section className={`${css.cuerpo} ${claseCuerpo}`}>
        {actual ? (
          <Fragment key={respuestas.length - (feedback === 'ninguno' ? 0 : 1)}>{children(partida, actual)}</Fragment>
        ) : (
          <div className={css.zonaProblema}>
            <SinProblema errorConexion={estado.errorConexion} espera={espera} onReintentar={reintentar} />
          </div>
        )}
      </section>

      <Celebracion nivel={celebrarNivel} />
    </main>
  );
}
