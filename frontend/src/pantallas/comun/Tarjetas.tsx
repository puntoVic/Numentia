import type { CSSProperties, ReactNode } from 'react';
import { recompensasDe } from '../../progreso/copiaLocal';
import { type Apartado, DIBUJOS, NOMBRES } from '../../progreso/ninosLocal';
import { Retrato } from '../ninos/Retrato';
import { loConseguido } from '../padres/loConseguido';
import { Cabecera } from './Cabecera';
import css from './Tarjetas.module.css';

/** Para lo que lee un adulto: un título y debajo las tarjetas. Sin `onVolver` solo se puede seguir. */
export const Marco = ({ titulo, onVolver, children }: { titulo: string; onVolver?: () => void; children: ReactNode }) => (
  <main className={css.pantalla} style={{ '--color': 'var(--tinta)' } as CSSProperties}>
    {onVolver ? (
      <Cabecera onSalir={onVolver} volver="Volver">
        {titulo}
      </Cabecera>
    ) : (
      <h1 className={css.titulo}>{titulo}</h1>
    )}
    {children}
  </main>
);

/** Con uno solo no se pone dibujo: hasta que hay dos, nadie lo ha elegido. */
export const Ninos = ({ ninos }: { ninos: readonly Apartado[] }) => (
  <ul className={css.ninos}>
    {ninos.map((nino) => {
      const dibujo = dibujoConocido(nino);
      return (
        <li key={nino.id}>
          {ninos.length > 1 && <Retrato dibujo={dibujo} />}
          <span>
            {ninos.length > 1 && <strong>{NOMBRES[dibujo]}</strong>}
            {loConseguido(recompensasDe(nino))}
          </span>
        </li>
      );
    })}
  </ul>
);

/** Una copia o la cuenta pueden traer uno que esta versión no tiene. */
export const dibujoConocido = ({ dibujo }: Apartado) => (DIBUJOS.includes(dibujo) ? dibujo : DIBUJOS[0]!);

/** «28 de diciembre de 2026». */
export const dia = (fecha: string): string => new Date(fecha).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' });

/** «28 de diciembre de 2026, 17:05». */
export const momento = (fecha: string): string => `${dia(fecha)}, ${new Date(fecha).toLocaleTimeString('es', { hour: 'numeric', minute: '2-digit' })}`;
