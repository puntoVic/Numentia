import { useEffect, useState } from 'react';
import css from './AyudaVisual.module.css';

/** Tras un fallo. Aparece cuando ya se ha podido ver la explicación: primero se mira. */
export function Seguir({ esperaMs, onClick }: { esperaMs: number; onClick: () => void }) {
  const [listo, setListo] = useState(false);

  useEffect(() => {
    const temporizador = setTimeout(() => setListo(true), esperaMs);
    return () => clearTimeout(temporizador);
  }, [esperaMs]);

  return (
    <button className={`boton boton-principal ${css.seguir} ${listo ? css.visible : ''}`} disabled={!listo} onClick={onClick}>
      Seguir →
    </button>
  );
}
