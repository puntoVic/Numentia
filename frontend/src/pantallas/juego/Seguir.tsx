import { useEffect, useState } from 'react';
import css from './AyudaVisual.module.css';

/** Lo que tarda en verse una explicación sin animación. También evita que un doble toque se la salte. */
const MIRAR_MS = 900;

/** Tras un fallo. Aparece cuando ya se ha podido ver la explicación: primero se mira. */
export function Seguir({ esperaMs = MIRAR_MS, onClick }: { esperaMs?: number; onClick: () => void }) {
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
