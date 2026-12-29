import type { TipoReto } from '../../api/contratos';
import { numeroDeEjercicio, type Respuesta } from '../../juego/juego';
import { useMision } from '../../juego/useMision';
import type { PartidaEnCurso } from '../../juego/usePartida';
import { MISION } from '../../progreso/retos';
import { EjercicioBalanza } from '../balanza/PantallaBalanza';
import cssBalanza from '../balanza/PantallaBalanza.module.css';
import { EjercicioDuelo } from '../duelo/PantallaDuelo';
import cssDuelo from '../duelo/PantallaDuelo.module.css';
import { EjercicioPuntos } from '../puntos/PantallaPuntos';
import cssPuntos from '../puntos/PantallaPuntos.module.css';
import { Cuenta } from './Cuenta';
import { Partida } from './Partida';

interface Props {
  onSalir: () => void;
  onTerminar: (respuestas: readonly Respuesta[]) => void;
}

const CLASES: Partial<Record<TipoReto, string>> = { PuntosRelampago: cssPuntos.cuerpo, Balanza: cssBalanza.cuerpo, Duelo: cssDuelo.cuerpo };

/** La misión de hoy: cada ejercicio, con la pantalla, el color y la ayuda del juego del que viene. */
export function PantallaMision({ onSalir, onTerminar }: Props) {
  const partida = useMision();

  return (
    <Partida
      partida={partida}
      color={MISION.color}
      insignia="Misión"
      claseCuerpo={partida.actual && CLASES[partida.actual.reto]}
      onSalir={onSalir}
      onTerminar={onTerminar}
    >
      <Ejercicio partida={partida} />
    </Partida>
  );
}

function Ejercicio({ partida }: { partida: PartidaEnCurso }) {
  const { actual, estado } = partida;
  switch (actual?.reto) {
    case 'PuntosRelampago':
      return <EjercicioPuntos key={numeroDeEjercicio(estado)} partida={partida} dibujo={actual} conRayo />;
    case 'Balanza':
      return <EjercicioBalanza key={numeroDeEjercicio(estado)} partida={partida} problema={actual} />;
    case 'Duelo':
      return <EjercicioDuelo key={numeroDeEjercicio(estado)} partida={partida} problema={actual} />;
    default:
      return <Cuenta partida={partida} espera="Preparando la misión" />;
  }
}
