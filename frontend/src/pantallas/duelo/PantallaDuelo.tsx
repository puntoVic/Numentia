import { type CSSProperties, useEffect, useRef } from 'react';
import {
  cartasDe,
  DERECHA,
  explicar,
  IGUALES,
  IZQUIERDA,
  nubes,
  puedenValerLoMismo,
  seVeConPuntos,
  SIN_TOCAR_MS,
  textoDe,
  type Tira,
  tiras,
  valor,
} from '../../juego/duelo';
import type { ProblemaEnCola, Respuesta } from '../../juego/juego';
import type { PartidaEnCurso } from '../../juego/usePartida';
import { felicitacion } from '../juego/felicitaciones';
import juego from '../juego/PantallaJuego.module.css';
import { PantallaReto } from '../juego/PantallaReto';
import { Seguir } from '../juego/Seguir';
import { NubeDePuntos } from './NubeDePuntos';
import css from './PantallaDuelo.module.css';

/** Lo que tarda en verse la explicación. También evita que un doble toque se la salte. */
const MIRAR_MS = 900;

const LADOS = [IZQUIERDA, DERECHA] as const;
const SIGNOS = { [IGUALES]: '=', [IZQUIERDA]: '>', [DERECHA]: '<' } as Record<number, string>;

interface Props {
  onSalir: () => void;
  onTerminar: (respuestas: readonly Respuesta[]) => void;
}

/** «Duelo de cantidades»: un reto como los demás, pero se responde tocando la carta que vale más. */
export function PantallaDuelo({ onSalir, onTerminar }: Props) {
  return (
    <PantallaReto reto="Duelo" espera="Preparando el duelo" claseCuerpo={css.cuerpo} onSalir={onSalir} onTerminar={onTerminar}>
      {(partida, actual) => <EjercicioDuelo partida={partida} problema={actual} />}
    </PantallaReto>
  );
}

/**
 * Uno nuevo en cada ejercicio. No hay segundo intento: con dos cartas sería tocar la otra. Tampoco hay dibujo antes
 * de responder, porque aquí daría la respuesta.
 */
export function EjercicioDuelo({ partida, problema }: { partida: PartidaEnCurso; problema: ProblemaEnCola }) {
  const { feedback, respuestas } = partida.estado;
  const salioEn = useRef(0);
  useEffect(() => {
    salioEn.current = performance.now();
  }, []);

  const responder = (cual: number) => {
    const tiempoMs = performance.now() - salioEn.current;
    if (tiempoMs >= SIN_TOCAR_MS) {
      partida.responder(cual, tiempoMs);
    }
  };

  const cartas = cartasDe(problema);
  const dibujos = seVeConPuntos(problema) ? nubes(cartas) : null;
  const correcta = problema.respuestaCorrecta;
  const respondido = feedback !== 'ninguno';
  const fallo = feedback === 'fallo';
  const dada = respondido ? respuestas[respuestas.length - 1]!.dada : null;

  return (
    <div className={`${juego.zonaProblema} ${css.zona} ${fallo ? css.conAyuda : ''}`}>
      <p className={`${juego.mensaje} ${css.mensaje} ${feedback === 'acierto' ? juego.mensajeAcierto : ''}`} aria-live="polite">
        {fallo ? `¡Casi! ${explicar(problema)}` : respondido ? felicitacion(respuestas.length) : dibujos ? '¿Dónde hay más?' : '¿Cuál vale más?'}
      </p>

      <div className={css.duelo}>
        {LADOS.map((lado, i) => {
          const carta = cartas[i]!;
          const gana = respondido && (correcta === lado || correcta === IGUALES);
          const clase = gana ? `${css.gana} ${fallo ? '' : css.brinca}` : dada === lado ? css.tocada : '';
          return (
            <button
              key={lado}
              className={`${css.carta} ${clase}`}
              disabled={respondido}
              onClick={() => responder(lado)}
              aria-label={dibujos ? (respondido ? `${carta.a} puntos` : `Puntos de la ${lado === IZQUIERDA ? 'izquierda' : 'derecha'}`) : undefined}
            >
              <span className={css.dentro}>
                {dibujos ? (
                  <NubeDePuntos nube={dibujos[i]!} className={`${css.nube} ${respondido ? css.conNumero : ''}`} />
                ) : (
                  <span className={carta.b === 0 ? css.numero : css.cuenta}>{textoDe(carta)}</span>
                )}
                {respondido && (dibujos || carta.b !== 0) && <span className={css.vale}>{`${dibujos ? '' : '= '}${valor(carta)}`}</span>}
              </span>
            </button>
          );
        })}
        <span className={`${css.signo} ${respondido ? css.visto : ''}`} aria-hidden="true">
          {respondido && SIGNOS[correcta]}
        </span>
      </div>

      {fallo && (
        <div className={css.tiras}>
          {tiras(problema).map((tira, i) => (
            <Fila key={i} tira={tira} gana={correcta === LADOS[i]} />
          ))}
        </div>
      )}

      <div className={css.pie}>
        {fallo ? (
          <Seguir esperaMs={MIRAR_MS} onClick={partida.siguiente} />
        ) : (
          puedenValerLoMismo(problema) && (
            <button
              className={`${css.iguales} ${!respondido ? '' : correcta === IGUALES ? css.acertado : css.apagado}`}
              disabled={respondido}
              onClick={() => responder(IGUALES)}
            >
              <b aria-hidden="true">=</b> Valen lo mismo
            </button>
          )
        )}
      </div>
    </div>
  );
}

const Fila = ({ tira: { cuenta, casillas }, gana }: { tira: Tira; gana: boolean }) => (
  <div className={`${css.fila} ${gana ? css.masLarga : ''}`}>
    <span>{cuenta}</span>
    <div className={`${css.tira} ${casillas.length === 10 ? css.decenas : ''}`} aria-hidden="true">
      {casillas.map(({ tipo, sobra, lleno }, i) => (
        <span
          key={i}
          className={`${css.casilla} ${css[tipo]} ${sobra ? css.sobra : ''} ${lleno > 0 && lleno < 1 ? css.parte : ''}`}
          style={{ '--lleno': `${lleno * 100}%` } as CSSProperties}
        />
      ))}
    </div>
  </div>
);
