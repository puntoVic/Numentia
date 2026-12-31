import { type CSSProperties, type MouseEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { diasSinCopia, nadieHaTerminado } from '../../progreso/copiaLocal';
import { leerDiario } from '../../progreso/diarioLocal';
import { mirando } from '../../progreso/ninosLocal';
import { leerDominio, leerProgreso, leerRango } from '../../progreso/progresoLocal';
import { diaDeHoy, leerRecompensas } from '../../progreso/recompensasLocal';
import {
  contarAciertos,
  type EstadoPaso,
  type FilaJuego,
  type Foco,
  type Guardado,
  haceCuanto,
  haJugado,
  type PasoJugado,
  type ResumenPadres,
  resumirParaPadres,
} from '../../progreso/resumenPadres';
import { JUEGO_FUGAZ, retoCon } from '../../progreso/retos';
import { Cabecera } from '../comun/Cabecera';
import css from './PantallaPadres.module.css';

const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const LETRAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

const ESTADOS: Record<EstadoPaso, string> = { sale: 'Ya le sale', practica: 'Practicando', descubrir: 'Por descubrir' };

const conColor = (color: string) => ({ '--color': color }) as CSSProperties;

/** Todo lo que se va a enseñar, de una vez: `null` si aún no ha jugado. */
function leerResumen() {
  const recompensas = leerRecompensas();
  const guardado: Guardado = {
    hoy: diaDeHoy(),
    diario: leerDiario(),
    dominio: leerDominio(),
    progreso: leerProgreso,
    elegido: (juego) => retoCon(juego, leerRango(juego)),
  };
  if (!haJugado(guardado) && !recompensas.fugazTerminada) {
    return null;
  }
  const { fugazTerminada, fugaces } = recompensas;
  return { ...resumirParaPadres(guardado), hoy: guardado.hoy, fugazTerminada, fugaces: Math.max(0, ...Object.values(fugaces)) };
}

interface Props {
  nino: number;
  /** Para pasar de un niño a otro. */
  fichas: ReactNode;
  /** Lo que no es de ningún niño. */
  pie: ReactNode;
  /** Si hay cuenta no hace falta recordar que se haga una copia: se guarda sola. */
  conCuenta: boolean;
  avisos: ReactNode;
  onCopia: () => void;
  /** Para quien ya jugaba en otro dispositivo. */
  onSeguirAqui: () => void;
  onSalir: () => void;
}

/** Para adultos: si juega, qué le cuesta y qué se puede hacer en casa. Sin notas, sin porcentajes y sin tiempos. */
export function PantallaPadres({ nino, onSeguirAqui, ...marco }: Props) {
  const { conCuenta, onCopia } = marco;
  const [resumen] = useState(() => mirando(nino, leerResumen));
  const [abierto, setAbierto] = useState<FilaJuego | null>(null);

  if (resumen === null) {
    return (
      <Marco {...marco}>
        <section className={`${css.tarjeta} ${css.vacio}`}>
          <h2>Todavía no hay nada que contar</h2>
          <p>Cuando juegue una partida, aquí verás qué le sale, qué está practicando y cómo ayudar en casa.</p>
          {nadieHaTerminado() && (
            <p className={css.otroDispositivo}>
              {conCuenta ? '¿Falta algo que había aquí?' : '¿Ya jugaba en otro dispositivo?'}{' '}
              <button className={css.copia} onClick={onSeguirAqui}>
                {conCuenta ? 'Copia de seguridad' : onSeguirAqui === onCopia ? 'Recuperar una copia' : 'Traer lo que tenía'}
              </button>
            </p>
          )}
        </section>
      </Marco>
    );
  }

  return (
    <Marco {...marco}>
      <div className={css.columnas}>
        <div className={css.columna}>
          <Semana {...resumen.semana} />
          <Ahora foco={resumen.foco} />
          <section className={`${css.tarjeta} ${css.casa}`}>
            <h2>En casa, 5 minutos sin pantalla</h2>
            <p>{resumen.casa}</p>
            <p className={css.pregunta}>
              Al terminar, pregúntale <strong>«¿Cómo lo pensaste?»</strong>, aunque haya acertado.
            </p>
          </section>
        </div>

        <section className={css.tarjeta}>
          <h2>Qué le va saliendo</h2>
          <p className={css.leyenda}>
            {(Object.keys(ESTADOS) as EstadoPaso[]).map((estado) => (
              <span key={estado}>
                <i className={css[estado]} /> {ESTADOS[estado]}
              </span>
            ))}
          </p>
          {resumen.juegos.map((fila) => (
            <button key={fila.juego} className={css.juego} style={conColor(fila.color)} onClick={() => setAbierto(fila)}>
              <strong>{fila.titulo}</strong>
              <span className={css.pasos}>
                <span>
                  {fila.pasos.map((paso) => (
                    <Casilla key={paso.nombre} paso={paso} />
                  ))}
                </span>
              </span>
              <span className={css.ir} aria-hidden="true">
                ›
              </span>
            </button>
          ))}
          <div className={css.juego} style={conColor(JUEGO_FUGAZ.color)}>
            <strong>{JUEGO_FUGAZ.titulo}</strong>
            <span className={css.fugaces}>
              {resumen.fugaces > 0
                ? `Ha sumado hasta ${resumen.fugaces} números seguidos`
                : resumen.fugazTerminada
                  ? 'Ya lo ha probado'
                  : 'Todavía no lo ha probado'}
            </span>
          </div>
          <p className={css.nota}>
            Es lo que calcula el juego con sus respuestas: no es una nota ni un examen.{' '}
            {conCuenta ? 'Se guarda en este dispositivo y en tu cuenta.' : 'Solo se guarda en este dispositivo.'}{' '}
            <button className={css.copia} onClick={onCopia}>
              Copia de seguridad
            </button>
          </p>
        </section>
      </div>

      {abierto && <Detalle fila={abierto} hoy={resumen.hoy} onCerrar={() => setAbierto(null)} />}
    </Marco>
  );
}

const Marco = ({ fichas, pie, conCuenta, avisos, onCopia, onSalir, children }: Omit<Props, 'nino' | 'onSeguirAqui'> & { children: ReactNode }) => {
  const sinCopia = conCuenta ? null : diasSinCopia();
  return (
    <main className={css.pantalla} style={conColor('var(--tinta)')}>
      <div className={css.arriba}>
        <div className={css.quien}>
          <Cabecera onSalir={onSalir}>Cómo va</Cabecera>
          {fichas}
        </div>
        {avisos}
        {sinCopia !== null && (
          <p className={css.sinCopia}>
            <span>
              Hay <strong>{sinCopia} días de juego</strong> que no están en ninguna copia. Si este dispositivo se rompe, se pierden.
            </span>
            <button className={css.copia} onClick={onCopia}>
              Hacer una copia
            </button>
          </p>
        )}
      </div>
      {children}
      {pie}
    </main>
  );
};

function Semana({ dias, ejercicios, aciertos }: ResumenPadres['semana']) {
  const textos = { jugo: 'jugó', no: 'no jugó', falta: 'por venir' };
  return (
    <section className={css.tarjeta}>
      <h2>Esta semana</h2>
      <ol className={css.dias}>
        {dias.map((dia, i) => (
          <li key={DIAS[i]} className={css[dia]} aria-label={`${DIAS[i]}: ${textos[dia]}`}>
            {LETRAS[i]}
          </li>
        ))}
      </ol>
      <p>{contarAciertos(ejercicios, aciertos)}</p>
    </section>
  );
}

function Ahora({ foco }: { foco: Foco }) {
  switch (foco.tipo) {
    case 'pronto':
      return (
        <section className={css.tarjeta}>
          <h2>Aún no se ve qué le cuesta</h2>
          <p>Hacen falta dos o tres partidas recientes. Los primeros fallos de un juego no dicen nada: está aprendiendo cómo se juega.</p>
        </section>
      );

    case 'todo':
      return (
        <section className={css.tarjeta}>
          <h2>Le sale todo lo que ha jugado</h2>
          <p>Puede probar otro juego, o sumas y restas con números más altos.</p>
        </section>
      );

    case 'sigue':
      return (
        <section className={`${css.tarjeta} ${css.ahora}`} style={conColor(foco.color)}>
          <h2>
            Nada se le atasca. Ahora toca <span className={css.ejemplo}>{foco.paso.ejemplo}</span>
          </h2>
          <p>
            <strong>{foco.paso.nombre}.</strong> {foco.paso.truco}
          </p>
        </section>
      );

    case 'cuesta':
      return (
        <section className={`${css.tarjeta} ${css.ahora}`} style={conColor(foco.color)}>
          <h2>
            Ahora le cuesta <span className={css.ejemplo}>{foco.paso.ejemplo}</span>
          </h2>
          <p>
            <strong>{foco.paso.nombre}.</strong> Estos días falló {foco.fallos} de {foco.respuestas}. Sobre todo:
          </p>
          <ul className={css.cuentas}>
            {foco.cuentas.map((cuenta) => (
              <li key={cuenta}>{cuenta}</li>
            ))}
          </ul>
          <p>{foco.paso.truco}</p>
        </section>
      );
  }
}

/** «8 + 5 = 10 + ?», con la letra más pequeña. */
const LARGO_NORMAL = 10;

const Casilla = ({ paso: { ejemplo, estado } }: { paso: PasoJugado }) => (
  <span className={`${css.paso} ${css[estado]} ${ejemplo.length > LARGO_NORMAL ? css.largo : ''}`} role="img" aria-label={`${ejemplo}: ${ESTADOS[estado]}`}>
    <span>{ejemplo}</span>
  </span>
);

/** Un juego por dentro: qué se practica en cada nivel y cuándo fue la última vez. */
function Detalle({ fila, hoy, onCerrar }: { fila: FilaJuego; hoy: string; onCerrar: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialogo.current!;
    d.showModal();
    return () => d.close();
  }, []);

  // Al tocar fuera: el fondo es del propio diálogo, y lo de dentro es siempre otro elemento.
  const alTocar = (e: MouseEvent) => {
    if (e.target === dialogo.current) {
      onCerrar();
    }
  };

  return (
    <dialog ref={dialogo} className={css.detalle} style={conColor(fila.color)} onCancel={onCerrar} onClick={alTocar} aria-labelledby="detalle">
      <div>
        <header>
          <h2 id="detalle">{fila.titulo}</h2>
          <button onClick={onCerrar} aria-label="Cerrar">
            ✕
          </button>
        </header>
        <p>{fila.que}</p>
        <ol>
          {fila.pasos.map((paso) => (
            <li key={paso.nombre}>
              <Casilla paso={paso} />
              <span>
                {paso.nombre}
                {paso.ultimoDia && <small>La última vez, {haceCuanto(paso.ultimoDia, hoy)}</small>}
              </span>
              <em className={css[`texto_${paso.estado}`]}>{ESTADOS[paso.estado]}</em>
            </li>
          ))}
        </ol>
        {fila.otros.length > 0 && (
          <p className={css.otros}>
            También ha jugado: {fila.otros.map(({ titulo, salen }) => `${titulo.toLowerCase()} (${salen} de ${fila.pasos.length})`).join(', ')}. Entre
            paréntesis, los pasos que ya le salen.
          </p>
        )}
      </div>
    </dialog>
  );
}
