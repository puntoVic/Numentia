import type { Respuesta } from '../../juego/juego';
import { useMision } from '../../juego/useMision';
import { MISION } from '../../progreso/retos';
import { Partida } from './Partida';

interface Props {
  onSalir: () => void;
  onTerminar: (respuestas: readonly Respuesta[]) => void;
}

/** La misión de hoy: cada ejercicio, con el color y la ayuda del juego del que viene. */
export function PantallaMision({ onSalir, onTerminar }: Props) {
  return (
    <Partida
      partida={useMision()}
      color={MISION.color}
      insignia="Misión"
      espera="Preparando la misión"
      onSalir={onSalir}
      onTerminar={onTerminar}
    />
  );
}
