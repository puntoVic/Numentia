import type { CSSProperties } from 'react';
import { type Rango, RANGOS } from '../../api/contratos';
import { leerProgreso, leerRango } from '../../progreso/progresoLocal';
import { JUEGOS, type JuegoConRango, retoCon } from '../../progreso/retos';
import { Cabecera } from '../comun/Cabecera';
import { PuntosNivel } from '../comun/PuntosNivel';
import css from './PantallaElegirRango.module.css';

interface Props {
  juego: JuegoConRango;
  onElegir: (rango: Rango) => void;
  onSalir: () => void;
}

/** Hasta qué número se quiere sumar o restar. Un toque y se juega; cada rango enseña su propio nivel. */
export function PantallaElegirRango({ juego, onElegir, onSalir }: Props) {
  const ultimo = leerRango(juego);
  const { titulo, color } = JUEGOS[juego];

  return (
    <main className={css.pantalla} style={{ '--color': color } as CSSProperties}>
      <Cabecera onSalir={onSalir}>{titulo}</Cabecera>
      <h2 className={css.pregunta}>¿Hasta qué número?</h2>

      <div className={css.rangos}>
        {RANGOS.map((rango) => (
          <button
            key={rango}
            className={`${css.rango} ${rango === ultimo ? css.ultimo : ''}`}
            aria-current={rango === ultimo || undefined}
            onClick={() => onElegir(rango)}
          >
            <span className={css.numero}>{rango}</span>
            <PuntosNivel nivel={leerProgreso(retoCon(juego, rango)).nivel} />
          </button>
        ))}
      </div>
    </main>
  );
}
