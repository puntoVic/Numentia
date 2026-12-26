import { type CSSProperties, useEffect, useRef, useState } from 'react';
import type { Feedback, Respuesta } from '../../juego/juego';
import { ayudaDePuntos, type Dibujo, duracionDestello, marcosDePuntos, opciones, PREPARAR_MS, preguntaFaltan } from '../../juego/puntos';
import { useJuego } from '../../juego/useJuego';
import { usePantallaEncendida } from '../../juego/usePantallaEncendida';
import { JUEGOS } from '../../progreso/retos';
import { ApoyoVisual } from '../juego/ApoyoVisual';
import { AyudaVisual } from '../juego/AyudaVisual';
import { Barra } from '../juego/Barra';
import { Celebracion } from '../juego/Celebracion';
import { felicitacion } from '../juego/felicitaciones';
import juego from '../juego/PantallaJuego.module.css';
import { SinProblema } from '../juego/SinProblema';
import css from './PantallaPuntos.module.css';

interface Props {
  onSalir: () => void;
  onTerminar: (respuestas: readonly Respuesta[]) => void;
}

/** «Puntos relámpago»: un reto como los demás, pero se mira y se toca en vez de leer y teclear. */
export function PantallaPuntos({ onSalir, onTerminar }: Props) {
  const { estado, actual, terminada, nivel, celebrarNivel, responder, reintentar, siguiente } = useJuego('PuntosRelampago');
  const { respuestas, feedback } = estado;
  usePantallaEncendida();

  useEffect(() => {
    if (terminada) {
      onTerminar(respuestas);
    }
  }, [terminada, respuestas, onTerminar]);

  return (
    <main className={juego.pantalla} style={{ '--color': JUEGOS.PuntosRelampago.color } as CSSProperties}>
      <Barra respuestas={respuestas} insignia={`Nivel ${nivel ?? actual?.nivel ?? '…'}`} onSalir={onSalir} />

      <section className={`${juego.cuerpo} ${css.cuerpo}`}>
        {actual ? (
          <Ejercicio
            key={respuestas.length - (feedback === 'ninguno' ? 0 : 1)}
            dibujo={actual}
            correcta={actual.respuestaCorrecta}
            dada={feedback === 'ninguno' ? null : respuestas[respuestas.length - 1]!.dada}
            feedback={feedback}
            felicitacion={felicitacion(respuestas.length)}
            duracionMs={duracionDestello(respuestas)}
            enPausa={celebrarNivel !== null}
            onResponder={responder}
            onSeguir={siguiente}
          />
        ) : (
          <div className={juego.zonaProblema}>
            <SinProblema errorConexion={estado.errorConexion} espera="Preparando puntos" onReintentar={reintentar} />
          </div>
        )}
      </section>

      <Celebracion nivel={celebrarNivel} />
    </main>
  );
}

interface PropsEjercicio {
  dibujo: Dibujo;
  correcta: number;
  dada: number | null;
  feedback: Feedback;
  felicitacion: string;
  duracionMs: number;
  /** Mientras se celebra la subida de nivel no se enciende nada: estaría mirando a otro sitio. */
  enPausa: boolean;
  onResponder: (dada: number, tiempoMs: number) => void;
  onSeguir: () => void;
}

/** Un marco vacío, los puntos un instante y la pregunta. Con uno nuevo en cada ejercicio, todo empieza de cero. */
function Ejercicio({ dibujo, correcta, dada, feedback, felicitacion, duracionMs, enPausa, onResponder, onSeguir }: PropsEjercicio) {
  const [fase, setFase] = useState<'preparado' | 'encendido' | 'apagado'>('preparado');
  const [repetido, setRepetido] = useState(false);
  const apagadoEn = useRef<number | null>(null);
  const respondido = feedback !== 'ninguno';

  useEffect(() => {
    if (respondido || fase === 'apagado' || (fase === 'preparado' && enPausa)) {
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
    if (fase !== 'preparado') {
      onResponder(numero, apagadoEn.current === null ? 0 : performance.now() - apagadoEn.current);
    }
  };

  const ayuda = feedback === 'fallo' ? ayudaDePuntos(dibujo) : null;
  const vista = feedback === 'acierto' ? (preguntaFaltan(dibujo) ? 'explicado' : 'encendido') : fase === 'encendido' ? 'encendido' : 'apagado';
  const marcos = marcosDePuntos(dibujo, vista);
  const pregunta = preguntaFaltan(dibujo) ? '¿Cuántos faltan para 10?' : fase === 'apagado' ? '¿Cuántos había?' : '¡Mira bien!';

  return (
    <>
      <div className={`${juego.zonaProblema} ${css.zona} ${marcos.length > 1 ? css.dosMarcos : ''}`}>
        <p className={`${juego.mensaje} ${css.mensaje} ${feedback === 'acierto' ? juego.mensajeAcierto : ''}`} aria-live="polite">
          {ayuda ? `¡Casi! ${ayuda.descripcion}` : feedback === 'acierto' ? felicitacion : pregunta}
        </p>

        {ayuda ? (
          <AyudaVisual ayuda={ayuda} onSeguir={onSeguir} />
        ) : (
          <>
            <ApoyoVisual marcos={marcos} tenue={false} descripcion={vista === 'apagado' ? 'Los puntos, apagados' : 'Los puntos, encendidos'} />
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
            disabled={respondido}
            onClick={() => responder(numero)}
          >
            {numero}
          </button>
        ))}
      </div>
    </>
  );
}
