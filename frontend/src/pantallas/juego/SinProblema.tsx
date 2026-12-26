import { Espera } from './Espera';
import css from './PantallaJuego.module.css';

interface Props {
  errorConexion: boolean;
  espera: string;
  onReintentar: () => void;
}

/** Lo que se ve mientras no hay problema: la espera, o que no se ha podido pedir. */
export function SinProblema({ errorConexion, espera, onReintentar }: Props) {
  return errorConexion ? (
    <div className={css.aviso}>
      <p>No consigo hablar con el servidor.</p>
      <button className="boton boton-principal" onClick={onReintentar}>
        Reintentar
      </button>
    </div>
  ) : (
    <Espera texto={espera} />
  );
}
