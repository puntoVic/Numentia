import { type CSSProperties, useEffect, useState } from 'react';
import type { Ayuda } from '../../juego/ayudas';
import css from './AyudaVisual.module.css';
import { type Hueco, MarcoDiez } from './MarcoDiez';

// Ritmo de la animación: los puntos aparecen de uno en uno (como al contar), luego se tachan
// los que se quitan, después aparecen los pasos y por último el botón para seguir.
const ENTRE_PUNTOS_MS = 55;
const PAUSA_SEGUNDO_SUMANDO_MS = 250;
const DURACION_PUNTO_MS = 260;
const PAUSA_ANTES_DE_QUITAR_MS = 150;
const ENTRE_QUITADOS_MS = 70;
const DURACION_QUITAR_MS = 400;
const ENTRE_PASOS_MS = 350;
const ESPERA_MAXIMA_SEGUIR_MS = 2500;

interface Props {
  ayuda: Ayuda;
  onSeguir: () => void;
}

/** La estrategia dibujada tras un fallo. El botón aparece cuando termina la animación: primero se mira. */
export function AyudaVisual({ ayuda, onSeguir }: Props) {
  const { marcos, finPuntos } = programarAnimacion(ayuda);
  const esperaSeguir = Math.min(finPuntos + ayuda.pasos.length * ENTRE_PASOS_MS, ESPERA_MAXIMA_SEGUIR_MS);
  const [listo, setListo] = useState(false);

  useEffect(() => {
    const temporizador = setTimeout(() => setListo(true), esperaSeguir);
    return () => clearTimeout(temporizador);
  }, [esperaSeguir]);

  return (
    <div className={css.ayuda}>
      {marcos.length > 0 && (
        <div className={css.marcos} role="img" aria-label={ayuda.descripcion}>
          {marcos.map((huecos, i) => (
            <MarcoDiez key={i} huecos={huecos} />
          ))}
        </div>
      )}

      {ayuda.pasos.length > 0 && (
        <ol className={css.pasos}>
          {ayuda.pasos.map((paso, i) => (
            <li
              key={i}
              className={i === ayuda.pasos.length - 1 ? css.pasoFinal : css.paso}
              style={{ '--retraso': `${finPuntos + i * ENTRE_PASOS_MS}ms` } as CSSProperties}
            >
              {paso}
            </li>
          ))}
        </ol>
      )}

      <button className={`boton boton-principal ${css.seguir} ${listo ? css.visible : ''}`} disabled={!listo} onClick={onSeguir}>
        Seguir →
      </button>
    </div>
  );
}

/** Calcula cuándo aparece, se tacha y late cada punto. */
function programarAnimacion(ayuda: Ayuda): { marcos: Hueco[][]; finPuntos: number } {
  const conPunto = ayuda.marcos.flat().filter((p) => p !== 'vacio');
  const haySegundo = conPunto.includes('segundo');
  const quitados = conPunto.filter((p) => p === 'quitado').length;

  const finAparecer =
    conPunto.length === 0
      ? 0
      : (conPunto.length - 1) * ENTRE_PUNTOS_MS + (haySegundo ? PAUSA_SEGUNDO_SUMANDO_MS : 0) + DURACION_PUNTO_MS;
  const inicioQuitar = finAparecer + PAUSA_ANTES_DE_QUITAR_MS;
  const finPuntos = quitados === 0 ? finAparecer : inicioQuitar + (quitados - 1) * ENTRE_QUITADOS_MS + DURACION_QUITAR_MS;

  let orden = 0;
  let quitadosVistos = 0;
  const marcos = ayuda.marcos.map((marco) =>
    marco.map((punto): Hueco => {
      if (punto === 'vacio') {
        return { punto };
      }
      const retraso = orden++ * ENTRE_PUNTOS_MS + (punto === 'segundo' ? PAUSA_SEGUNDO_SUMANDO_MS : 0);
      // Se tacha desde el último punto hacia atrás, como al contar hacia atrás.
      const retrasoQuitar = punto === 'quitado' ? inicioQuitar + (quitados - 1 - quitadosVistos++) * ENTRE_QUITADOS_MS : 0;
      return {
        punto,
        resaltado: punto === ayuda.resaltar,
        estilo: {
          '--retraso': `${retraso}ms`,
          '--retraso-quitar': `${retrasoQuitar}ms`,
          '--retraso-latido': `${finPuntos + 100}ms`,
        } as CSSProperties,
      };
    }),
  );

  return { marcos, finPuntos };
}
