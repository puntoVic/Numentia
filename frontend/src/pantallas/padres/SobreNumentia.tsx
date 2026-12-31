import { estaInstalada } from '../../pwa/instalacion';
import css from './SobreNumentia.module.css';

interface Props {
  /** Dónde se guarda lo que consiguen, mientras no esté en todas las versiones de la app. */
  cuenta?: { titulo: string; detalle: string; onClick: () => void } | undefined;
  onQueEs: () => void;
  onInstalar: () => void;
  onBorrar: () => void;
}

/** Lo que no es de ningún niño, sino de la app y de este dispositivo. */
export function SobreNumentia({ cuenta, onQueEs, onInstalar, onBorrar }: Props) {
  return (
    <section className={css.tarjeta}>
      <h2>Sobre Numentia</h2>
      <div className={`${css.filas} ${cuenta ? css.cuatro : ''}`}>
        {cuenta && <Fila {...cuenta} />}
        <Fila titulo="Qué es y cómo se empieza" detalle="Lo que salió la primera vez" onClick={onQueEs} />
        {estaInstalada() ? (
          <Fila titulo="Instalarla en otro dispositivo" detalle="Los pasos de cada uno" onClick={onInstalar} />
        ) : (
          <Fila titulo="Instalarla" detalle="En este dispositivo o en otro" onClick={onInstalar} />
        )}
        <Fila titulo="Borrarlo todo" detalle="Antes vuelve a pedir el número" onClick={onBorrar} />
      </div>
    </section>
  );
}

const Fila = ({ titulo, detalle, onClick }: { titulo: string; detalle: string; onClick: () => void }) => (
  <button className={css.fila} onClick={onClick}>
    <span>
      <strong>{titulo}</strong>
      <small>{detalle}</small>
    </span>
    <span className={css.ir} aria-hidden="true">
      ›
    </span>
  </button>
);
