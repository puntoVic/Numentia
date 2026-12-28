import type { CSSProperties } from 'react';
import { type Dibujo, DIBUJOS, leerNinos, NOMBRES } from '../../progreso/ninosLocal';
import { Cabecera } from '../comun/Cabecera';
import css from './Cartas.module.css';
import { Carta, Cartas } from './Cartas';

interface Props {
  titulo: string;
  explicacion: string;
  /** El que ya tiene, que también puede volver a elegir. */
  suyo?: Dibujo;
  onElegir: (dibujo: Dibujo) => void;
  onSalir: () => void;
}

/** Lo elige el propio niño, con un adulto al lado: aquí solo se llega desde la zona de padres. */
export function PantallaDibujo({ titulo, explicacion, suyo, onElegir, onSalir }: Props) {
  const deOtro = leerNinos()
    .map((n) => n.dibujo)
    .filter((d) => d !== suyo);

  return (
    <main className={`${css.pantalla} ${css.conExplicacion}`} style={{ '--color': 'var(--tinta)' } as CSSProperties}>
      <Cabecera onSalir={onSalir} volver="Volver">
        {titulo}
      </Cabecera>
      <p className={css.explicacion}>{explicacion}</p>
      <Cartas cuantas={DIBUJOS.length}>
        {DIBUJOS.map((dibujo) => {
          const ocupado = deOtro.includes(dibujo);
          return (
            <Carta key={dibujo} dibujo={dibujo} texto={ocupado ? 'Ya juega' : NOMBRES[dibujo]} ocupado={ocupado} onClick={() => onElegir(dibujo)} />
          );
        })}
      </Cartas>
    </main>
  );
}
