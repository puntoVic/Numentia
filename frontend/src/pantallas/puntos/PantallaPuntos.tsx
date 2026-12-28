import { useEffect, useRef, useState } from 'react';
import type { ProblemaEnCola, Respuesta } from '../../juego/juego';
import { ayudaDePuntos, duracionDestello, marcosDePuntos, opciones, PREPARAR_MS, preguntaFaltan } from '../../juego/puntos';
import type { PartidaEnCurso } from '../../juego/usePartida';
import { ApoyoVisual } from '../juego/ApoyoVisual';
import { AyudaVisual } from '../juego/AyudaVisual';
import { felicitacion } from '../juego/felicitaciones';
import juego from '../juego/PantallaJuego.module.css';
import { PantallaReto } from '../juego/PantallaReto';
import css from './PantallaPuntos.module.css';

interface Props {
  onSalir: () => void;
  onTerminar: (respuestas: readonly Respuesta[]) => void;
}

/** «Puntos relámpago»: un reto como los demás, pero se mira y se toca en vez de leer y teclear. */
export function PantallaPuntos({ onSalir, onTerminar }: Props) {
  return (
    <PantallaReto reto="PuntosRelampago" espera="Preparando puntos" claseCuerpo={css.cuerpo} onSalir={onSalir} onTerminar={onTerminar}>
      {(partida, actual) => <EjercicioPuntos partida={partida} dibujo={actual} enPausa={partida.celebrarNivel !== null} />}
    </PantallaReto>
  );
}

interface PropsEjercicio {
  partida: PartidaEnCurso;
  dibujo: ProblemaEnCola;
  /** Mientras se celebra la subida de nivel no se enciende nada: estaría mirando a otro sitio. */
  enPausa?: boolean;
  /** Entre dos cuentas, el destello lo pillaría mirando el teclado: lo enciende el niño, tocando donde van a salir los puntos. */
  conRayo?: boolean;
}

/** Un marco vacío, los puntos un instante y la pregunta. Con uno nuevo en cada ejercicio, todo empieza de cero. */
export function EjercicioPuntos({ partida, dibujo, enPausa = false, conRayo = false }: PropsEjercicio) {
  const { respuestas, feedback } = partida.estado;
  const [fase, setFase] = useState<'esperando' | 'preparado' | 'encendido' | 'apagado'>(conRayo ? 'esperando' : 'preparado');
  const [repetido, setRepetido] = useState(false);
  const apagadoEn = useRef<number | null>(null);
  const respondido = feedback !== 'ninguno';
  const correcta = dibujo.respuestaCorrecta;
  const dada = respondido ? respuestas[respuestas.length - 1]!.dada : null;
  const duracionMs = duracionDestello(respuestas);

  useEffect(() => {
    if (respondido || fase === 'esperando' || fase === 'apagado' || (fase === 'preparado' && enPausa)) {
      return;
    }
    const temporizador = setTimeout(
      () => {
        if (fase === 'encendido') {
          apagadoEn.current ??= performance.now();
        }
        setFase(fase === 'preparado' ? 'encendido' : 'apagado');
      },
      fase === 'preparado' ? PREPARAR_MS : duracionMs,
    );
    return () => clearTimeout(temporizador);
  }, [respondido, fase, enPausa, duracionMs]);

  const verOtraVez = () => {
    setRepetido(true);
    setFase('encendido');
  };

  // El tiempo cuenta desde que se apagan por primera vez, y sigue corriendo si pide verlos otra vez.
  const responder = (numero: number) => {
    if (fase === 'encendido' || fase === 'apagado') {
      partida.responder(numero, apagadoEn.current === null ? 0 : performance.now() - apagadoEn.current);
    }
  };

  const ayuda = feedback === 'fallo' ? ayudaDePuntos(dibujo) : null;
  const vista = feedback === 'acierto' ? (preguntaFaltan(dibujo) ? 'explicado' : 'encendido') : fase === 'encendido' ? 'encendido' : 'apagado';
  const marcos = marcosDePuntos(dibujo, vista);
  const pregunta =
    fase === 'esperando'
      ? 'Toca el rayo y mira'
      : preguntaFaltan(dibujo)
        ? '¿Cuántos faltan para 10?'
        : fase === 'apagado'
          ? '¿Cuántos había?'
          : '¡Mira bien!';

  return (
    <>
      <div className={`${juego.zonaProblema} ${css.zona} ${marcos.length > 1 ? css.dosMarcos : ''}`}>
        <p className={`${juego.mensaje} ${css.mensaje} ${feedback === 'acierto' ? juego.mensajeAcierto : ''}`} aria-live="polite">
          {ayuda ? `¡Casi! ${ayuda.descripcion}` : feedback === 'acierto' ? felicitacion(respuestas.length) : pregunta}
        </p>

        {ayuda ? (
          <AyudaVisual ayuda={ayuda} onSeguir={partida.siguiente} />
        ) : (
          <>
            <div className={css.marco}>
              <ApoyoVisual marcos={marcos} tenue={false} descripcion={vista === 'apagado' ? 'Los puntos, apagados' : 'Los puntos, encendidos'} />
              {fase === 'esperando' && <Rayo onClick={() => setFase('preparado')} />}
            </div>
            <div className={css.pie}>
              {fase === 'apagado' && !repetido && !respondido && (
                <button className={css.otraVez} onClick={verOtraVez}>
                  Verlo otra vez
                </button>
              )}
            </div>
          </>
        )}
      </div>

      <div className={css.tira}>
        {opciones(dibujo).map((numero) => (
          <button
            key={numero}
            className={`${juego.tecla} ${css.numero} ${!respondido ? '' : numero === correcta ? css.correcta : numero === dada ? css.equivocada : ''}`}
            disabled={respondido || fase === 'esperando'}
            onClick={() => responder(numero)}
          >
            {numero}
          </button>
        ))}
      </div>
    </>
  );
}

const Rayo = ({ onClick }: { onClick: () => void }) => (
  <button className={css.rayo} onClick={onClick} aria-label="Encender los puntos">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M13.5 1.5 4 13.5h6.5L9.5 22.5 20 10h-7z" />
    </svg>
  </button>
);
