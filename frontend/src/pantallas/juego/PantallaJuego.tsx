import type { TipoReto } from '../../api/contratos';
import type { Respuesta } from '../../juego/juego';
import { useJuego } from '../../juego/useJuego';
import { juegoDe, JUEGOS } from '../../progreso/retos';
import { Celebracion } from './Celebracion';
import { Cuenta } from './Cuenta';
import { Partida } from './Partida';

interface Props {
  reto: TipoReto;
  onSalir: () => void;
  onTerminar: (respuestas: readonly Respuesta[]) => void;
}

/** Una partida de un solo reto, que cambia de nivel sobre la marcha. */
export function PantallaJuego({ reto, onSalir, onTerminar }: Props) {
  const { nivel, celebrarNivel, ...partida } = useJuego(reto);

  return (
    <Partida
      partida={partida}
      color={JUEGOS[juegoDe(reto)].color}
      insignia={`Nivel ${nivel ?? partida.actual?.nivel ?? '…'}`}
      onSalir={onSalir}
      onTerminar={onTerminar}
      aviso={<Celebracion nivel={celebrarNivel} />}
    >
      <Cuenta partida={partida} espera="Preparando retos" />
    </Partida>
  );
}
