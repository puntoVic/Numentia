import type { ReactNode } from 'react';
import { leerConexion } from '../../cuenta/conexionLocal';
import { loPendiente } from '../../cuenta/ninosDeLaCuenta';
import { leerNinos, type Nino, NOMBRES } from '../../progreso/ninosLocal';
import { Marco } from '../comun/Tarjetas';
import tarjetas from '../comun/Tarjetas.module.css';
import css from './Cuenta.module.css';
import { cuando, juntar } from './textos';

export interface Mensaje {
  bien: boolean;
  texto: string;
}

export const Aviso = ({ mensaje: { bien, texto } }: { mensaje: Mensaje }) => (
  <p className={bien ? tarjetas.bien : tarjetas.problema} role={bien ? 'status' : 'alert'}>
    {texto}
  </p>
);

/** Mientras contesta el servidor. */
export const Esperando = ({ titulo, texto, onVolver }: { titulo: string; texto: string; onVolver?: () => void }) => (
  <Una titulo={titulo} {...(onVolver && { onVolver })}>
    <p className={tarjetas.nota} role="status">
      {texto}
    </p>
  </Una>
);

/** Una pantalla con una sola tarjeta. */
export const Una = ({ titulo, onVolver, children }: { titulo: string; onVolver?: () => void; children: ReactNode }) => (
  <Marco titulo={titulo} {...(onVolver && { onVolver })}>
    <div className={`${tarjetas.tarjetas} ${tarjetas.una}`}>
      <section className={tarjetas.tarjeta}>{children}</section>
    </div>
  </Marco>
);

/** Con uno solo no se dice cómo se llama su dibujo: hasta que hay dos, nadie lo ha elegido. */
export const deQuien = (ninos: readonly Nino[]): string => (leerNinos().length > 1 ? ` de ${juntar(ninos.map((n) => NOMBRES[n.dibujo]))}` : '');

/** Qué hay aquí que no esté en la cuenta. Con todo guardado enseña `children`. */
export function LoQueFalta({ children }: { children: ReactNode }) {
  const { porGuardar, rechazados } = loPendiente();
  return (
    <>
      {porGuardar.length > 0 && (
        <p className={css.pendiente}>Falta por guardar lo último{deQuien(porGuardar)}. Se guardará solo en cuanto haya internet.</p>
      )}
      {rechazados.length > 0 && (
        <p className={tarjetas.problema}>
          Lo último{deQuien(rechazados)} no cabe en tu cuenta. Sigue en este dispositivo: puedes guardarlo en un archivo, desde «Copia de seguridad».
        </p>
      )}
      {porGuardar.length + rechazados.length === 0 && children}
    </>
  );
}

export function TodoGuardado() {
  const alDia = leerConexion()?.alDia;
  return <p className={tarjetas.bien}>Todo guardado.{alDia && ` La última vez, ${cuando(alDia)}.`}</p>;
}
