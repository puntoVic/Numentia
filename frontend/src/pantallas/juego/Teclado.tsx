import css from './PantallaJuego.module.css';

interface Props {
  /** Para colocar las teclas de otra manera. */
  clase?: string;
  entrada: string;
  bloqueado: boolean;
  /** Desactiva solo ✓ (se puede seguir tecleando). */
  comprobarDesactivado?: boolean;
  onDigito: (digito: number) => void;
  onBorrar: () => void;
  onComprobar: () => void;
}

/** Distribución de teléfono (1-2-3 arriba): la que el niño ya conoce de móviles y tablets. */
const DIGITOS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export function Teclado({ clase = '', entrada, bloqueado, comprobarDesactivado = false, onDigito, onBorrar, onComprobar }: Props) {
  return (
    <div className={`${css.teclado} ${clase}`}>
      {DIGITOS.map((d) => (
        <button key={d} className={css.tecla} disabled={bloqueado} onClick={() => onDigito(d)}>
          {d}
        </button>
      ))}
      <button className={`${css.tecla} ${css.teclaBorrar}`} disabled={bloqueado || entrada === ''} onClick={onBorrar} aria-label="Borrar">
        ⌫
      </button>
      <button className={css.tecla} disabled={bloqueado} onClick={() => onDigito(0)}>
        0
      </button>
      <button className={`${css.tecla} ${css.teclaOk}`} disabled={bloqueado || entrada === '' || comprobarDesactivado} onClick={onComprobar} aria-label="Comprobar">
        ✓
      </button>
    </div>
  );
}
