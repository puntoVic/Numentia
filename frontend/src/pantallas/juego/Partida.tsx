import { type CSSProperties, type ReactNode, useEffect } from 'react';
import { calcularAyuda, marcosDeApoyo } from '../../juego/ayudas';
import { PROBLEMAS_POR_PARTIDA, type Respuesta } from '../../juego/juego';
import type { PartidaEnCurso } from '../../juego/usePartida';
import { usePantallaEncendida } from '../../juego/usePantallaEncendida';
import { juegoDe, JUEGOS } from '../../progreso/retos';
import { ApoyoVisual } from './ApoyoVisual';
import { AyudaVisual } from './AyudaVisual';
import { Enunciado } from './Enunciado';
import { Espera } from './Espera';
import css from './PantallaJuego.module.css';
import { Teclado } from './Teclado';

const FELICITACIONES = ['¡Muy bien!', '¡Genial!', '¡Bravo!', '¡Así se hace!', '¡Perfecto!'];

interface Props {
  partida: PartidaEnCurso;
  /** El de la barra y la espera mientras no hay problema: cada problema trae el color de su juego. */
  color: string;
  /** Arriba a la derecha: el nivel, o que es la misión. */
  insignia: ReactNode;
  espera: string;
  onSalir: () => void;
  onTerminar: (respuestas: readonly Respuesta[]) => void;
  children?: ReactNode;
}

/** Diez problemas, uno a uno, con su teclado y su ayuda. Sirve para un solo reto y para varios mezclados. */
export function Partida({ partida, color, insignia, espera, onSalir, onTerminar, children }: Props) {
  const { estado, actual, terminada, teclear, borrar, comprobar, reintentar, siguiente } = partida;
  usePantallaEncendida();

  useEffect(() => {
    if (terminada) {
      onTerminar(estado.respuestas);
    }
  }, [terminada, estado.respuestas, onTerminar]);

  // Teclado físico: útil para probar en el ordenador.
  useEffect(() => {
    const alPulsar = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) teclear(Number(e.key));
      else if (e.key === 'Backspace') borrar();
      else if (e.key === 'Enter') (estado.feedback === 'fallo' ? siguiente : comprobar)();
    };
    window.addEventListener('keydown', alPulsar);
    return () => window.removeEventListener('keydown', alPulsar);
  }, [teclear, borrar, comprobar, siguiente, estado.feedback]);

  // Tras un fallo, la estrategia dibujada (la respuesta correcta ya se ve en la casilla).
  const ayuda = estado.feedback === 'fallo' && actual ? calcularAyuda(actual, actual.reto) : null;

  // Antes de responder, el mismo dibujo con el número que falta sin rellenar; al acertar, se rellena.
  const marcos =
    !actual || ayuda || actual.apoyo === 'Abstracto'
      ? []
      : estado.feedback === 'acierto'
        ? calcularAyuda(actual, actual.reto).marcos
        : marcosDeApoyo(actual, actual.reto);
  const problemaNumero = estado.respuestas.length - (estado.feedback === 'ninguno' ? 0 : 1);

  const mensaje =
    estado.feedback === 'acierto'
      ? FELICITACIONES[estado.respuestas.length % FELICITACIONES.length]
      : estado.feedback === 'fallo'
        ? '¡Casi! Mira:'
        : '';

  return (
    <main className={css.pantalla} style={{ '--color': actual ? JUEGOS[juegoDe(actual.reto)].color : color } as CSSProperties}>
      <header className={css.barra}>
        <button className={css.salir} onClick={onSalir} aria-label="Volver al menú">
          ←
        </button>

        <ol className={css.progreso} aria-label={`Problema ${Math.min(estado.respuestas.length + 1, PROBLEMAS_POR_PARTIDA)} de ${PROBLEMAS_POR_PARTIDA}`}>
          {Array.from({ length: PROBLEMAS_POR_PARTIDA }, (_, i) => {
            const respuesta = estado.respuestas[i];
            const clase = !respuesta ? css.pendiente : respuesta.correcta ? css.bien : css.mal;
            return <li key={i} className={clase} />;
          })}
        </ol>

        <span className={css.nivel}>{insignia}</span>
      </header>

      <section className={css.cuerpo}>
        <div className={`${css.zonaProblema} ${ayuda ? css.conAyuda : marcos.length > 0 ? css.conApoyo : ''}`}>
          {actual ? (
            <>
              <Enunciado problema={actual} entrada={estado.entrada} feedback={estado.feedback} />
              <p className={`${css.mensaje} ${estado.feedback === 'fallo' ? css.mensajeFallo : css.mensajeAcierto}`} aria-live="polite">
                {mensaje}
              </p>
              {marcos.length > 0 && <ApoyoVisual key={problemaNumero} marcos={marcos} tenue={actual.apoyo === 'Semitransparente'} />}
              {ayuda && <AyudaVisual key={estado.respuestas.length} ayuda={ayuda} onSeguir={siguiente} />}
            </>
          ) : estado.errorConexion ? (
            <div className={css.aviso}>
              <p>No consigo hablar con el servidor.</p>
              <button className="boton boton-principal" onClick={reintentar}>
                Reintentar
              </button>
            </div>
          ) : (
            <Espera texto={espera} />
          )}
        </div>

        <Teclado
          entrada={estado.entrada}
          bloqueado={!actual || estado.feedback !== 'ninguno'}
          onDigito={teclear}
          onBorrar={borrar}
          onComprobar={comprobar}
        />
      </section>

      {children}
    </main>
  );
}
