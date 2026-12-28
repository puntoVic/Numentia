import { Fragment, type ReactNode } from 'react';
import type { TipoReto } from '../../api/contratos';
import { numeroDeEjercicio, type ProblemaEnCola, type Respuesta } from '../../juego/juego';
import { useJuego } from '../../juego/useJuego';
import { juegoDe, JUEGOS } from '../../progreso/retos';
import { Celebracion } from './Celebracion';
import css from './PantallaJuego.module.css';
import { Partida } from './Partida';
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

/** Lo que comparten los retos con pantalla propia: el nivel, la espera y la subida de nivel. */
export function PantallaReto({ reto, espera, claseCuerpo, onSalir, onTerminar, children }: Props) {
  const juego = useJuego(reto);
  const { estado, actual, nivel, celebrarNivel, reintentar } = juego;

  return (
    <Partida
      partida={juego}
      color={JUEGOS[juegoDe(reto)].color}
      insignia={`Nivel ${nivel ?? actual?.nivel ?? '…'}`}
      claseCuerpo={claseCuerpo}
      onSalir={onSalir}
      onTerminar={onTerminar}
      aviso={<Celebracion nivel={celebrarNivel} />}
    >
      {actual ? (
        <Fragment key={numeroDeEjercicio(estado)}>{children(juego, actual)}</Fragment>
      ) : (
        <div className={css.zonaProblema}>
          <SinProblema errorConexion={estado.errorConexion} espera={espera} onReintentar={reintentar} />
        </div>
      )}
    </Partida>
  );
}
