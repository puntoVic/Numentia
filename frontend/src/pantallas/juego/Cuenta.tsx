import { calcularAyuda, marcosDeApoyo } from '../../juego/ayudas';
import { numeroDeEjercicio } from '../../juego/juego';
import type { PartidaEnCurso } from '../../juego/usePartida';
import { useTecladoFisico } from '../../juego/useTecladoFisico';
import { ApoyoVisual } from './ApoyoVisual';
import { AyudaVisual } from './AyudaVisual';
import { Enunciado } from './Enunciado';
import { felicitacion } from './felicitaciones';
import css from './PantallaJuego.module.css';
import { SinProblema } from './SinProblema';
import { Teclado } from './Teclado';

/** Una cuenta que se responde con el teclado, con su dibujo y su ayuda. Sin cuenta todavía, la espera. */
export function Cuenta({ partida, espera }: { partida: PartidaEnCurso; espera: string }) {
  const { estado, actual, teclear, borrar, comprobar, reintentar, siguiente } = partida;
  useTecladoFisico(teclear, borrar, estado.feedback === 'fallo' ? siguiente : comprobar);

  // Tras un fallo, la estrategia dibujada (la respuesta correcta ya se ve en la casilla).
  const ayuda = estado.feedback === 'fallo' && actual ? calcularAyuda(actual, actual.reto) : null;

  // Antes de responder, el mismo dibujo con el número que falta sin rellenar; al acertar, se rellena.
  const marcos =
    !actual || ayuda || actual.apoyo === 'Abstracto'
      ? []
      : estado.feedback === 'acierto'
        ? calcularAyuda(actual, actual.reto).marcos
        : marcosDeApoyo(actual, actual.reto);

  const mensaje =
    estado.feedback === 'acierto'
      ? felicitacion(estado.respuestas.length)
      : estado.feedback === 'fallo'
        ? '¡Casi! Mira:'
        : '';

  return (
    <>
      <div className={`${css.zonaProblema} ${ayuda ? css.conAyuda : marcos.length > 0 ? css.conApoyo : ''}`}>
        {actual ? (
          <>
            <Enunciado problema={actual} entrada={estado.entrada} feedback={estado.feedback} />
            <p className={`${css.mensaje} ${estado.feedback === 'fallo' ? css.mensajeFallo : css.mensajeAcierto}`} aria-live="polite">
              {mensaje}
            </p>
            {marcos.length > 0 && <ApoyoVisual key={numeroDeEjercicio(estado)} marcos={marcos} tenue={actual.apoyo === 'Semitransparente'} />}
            {ayuda && <AyudaVisual key={estado.respuestas.length} ayuda={ayuda} onSeguir={siguiente} />}
          </>
        ) : (
          <SinProblema errorConexion={estado.errorConexion} espera={espera} onReintentar={reintentar} />
        )}
      </div>

      <Teclado
        entrada={estado.entrada}
        bloqueado={!actual || estado.feedback !== 'ninguno'}
        onDigito={teclear}
        onBorrar={borrar}
        onComprobar={comprobar}
      />
    </>
  );
}
