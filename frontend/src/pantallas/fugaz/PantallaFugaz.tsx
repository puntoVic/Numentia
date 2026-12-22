import { type CSSProperties, useEffect } from 'react';
import type { SerieFugaz } from '../../api/contratos';
import {
  type ConfigFugaz,
  type Desenlace,
  numerosEnPantalla,
  resumirFugaz,
  RONDAS_POR_PARTIDA,
  serieActual,
  tiempoDeNumero,
  type TiempoNumero,
} from '../../juego/fugaz';
import type { Resumen } from '../../juego/juego';
import { useFugaz } from '../../juego/useFugaz';
import { usePantallaEncendida } from '../../juego/usePantallaEncendida';
import { JUEGO_FUGAZ } from '../../progreso/retos';
import { Espera } from '../juego/Espera';
import juego from '../juego/PantallaJuego.module.css';
import { Teclado } from '../juego/Teclado';
import css from './PantallaFugaz.module.css';
import { Planeta } from './Planeta';

/** Cada número de la ronda en un color distinto (los de los retos): así se nota que es otro. */
const TONOS = ['#E0601B', '#6A4CF0', '#138A55', '#1273D4', '#D42F66', '#A86F00'];

/**
 * Centro de cada hueco, en % del escenario: 3 columnas × 2 filas. Dos números vecinos coinciden en
 * pantalla durante el solape, así que la separación tiene que ser mayor que --tam (ver el CSS).
 */
const COLUMNAS = [18, 50, 82];
const FILAS = [27, 73];

const tono = (indice: number) => TONOS[indice % TONOS.length];

const MENSAJES: Record<Desenlace, string> = {
  acierto: '¡Genial!',
  fallo: '¡Casi!',
  tiempo: '¡Se acabó el tiempo!',
};

interface Props {
  config: ConfigFugaz;
  onSalir: () => void;
  onTerminar: (resumen: Resumen) => void;
}

export function PantallaFugaz({ config, onSalir, onTerminar }: Props) {
  const {
    estado,
    velocidad,
    terminada,
    puedeComprobar,
    empezar,
    teclear,
    borrar,
    comprobar,
    reintentar,
    numeroAparecido,
    relevo,
    numeroApagado,
  } = useFugaz(config);
  const serie = serieActual(estado);
  const jugada = estado.fase === 'resuelta' ? estado.jugadas[estado.jugadas.length - 1] : undefined;
  usePantallaEncendida();

  const continuar = terminada ? () => onTerminar(resumirFugaz(estado.jugadas)) : empezar;

  // Teclado físico: útil para probar en el ordenador.
  useEffect(() => {
    const alPulsar = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) teclear(Number(e.key));
      else if (e.key === 'Backspace') borrar();
      else if (e.key === 'Enter') {
        if (estado.fase === 'mostrando') comprobar();
        else if (estado.fase === 'preparada' || estado.fase === 'resuelta') continuar();
      }
    };
    window.addEventListener('keydown', alPulsar);
    return () => window.removeEventListener('keydown', alPulsar);
  }, [teclear, borrar, comprobar, continuar, estado.fase]);

  return (
    <main className={juego.pantalla} style={{ '--color': JUEGO_FUGAZ.color } as CSSProperties}>
      <header className={juego.barra}>
        <button className={juego.salir} onClick={onSalir} aria-label="Volver al menú">
          ←
        </button>

        <ol className={juego.progreso} aria-label={`Ronda ${Math.min(estado.ronda + 1, RONDAS_POR_PARTIDA)} de ${RONDAS_POR_PARTIDA}`}>
          {Array.from({ length: RONDAS_POR_PARTIDA }, (_, i) => {
            const ronda = estado.jugadas[i];
            const clase = !ronda ? juego.pendiente : ronda.desenlace === 'acierto' ? juego.bien : juego.mal;
            return <li key={i} className={clase} />;
          })}
        </ol>

        <span className={juego.nivel}>
          <Planeta planeta={velocidad.id} /> {config.cantidad} números
        </span>
      </header>

      <section className={juego.cuerpo}>
        <div className={`${juego.zonaProblema} ${css.zona}`}>
          {estado.fase === 'cargando' && <Espera texto="Preparando números" />}

          {estado.fase === 'error' && (
            <div className={juego.aviso}>
              <p>No consigo hablar con el servidor.</p>
              <button className="boton boton-principal" onClick={reintentar}>
                Reintentar
              </button>
            </div>
          )}

          {estado.fase === 'preparada' && (
            <div className={css.intro}>
              <p className={css.ronda}>
                Ronda 1 de {RONDAS_POR_PARTIDA}
              </p>
              <p className={css.instruccion}>Suma los números antes de que se apague el último</p>
              <button className="boton boton-principal" onClick={empezar}>
                ¡Empezar!
              </button>
            </div>
          )}

          {estado.fase === 'mostrando' && serie && (
            <>
              <div className={css.escenario}>
                {/* Cada número tiene su propia key: el que se apaga sigue su animación cuando sale el siguiente. */}
                {numerosEnPantalla(estado).map((indice) => {
                  const ultimo = indice === serie.numeros.length - 1;
                  return (
                    <Burbuja
                      key={`${estado.ronda}-${indice}`}
                      numero={serie.numeros[indice] ?? 0}
                      hueco={estado.huecos[indice] ?? 0}
                      indice={indice}
                      ultimo={ultimo}
                      tiempo={tiempoDeNumero(velocidad, ultimo)}
                      onAparece={numeroAparecido}
                      onRelevo={relevo}
                      onApagado={numeroApagado}
                    />
                  );
                })}
              </div>
              <div className={css.respuesta}>
                <span className={css.etiqueta}>Suma =</span>
                <span className={`${juego.casilla} ${juego.casillaActiva}`}>
                  {estado.entrada || <span className={juego.cursor} />}
                </span>
              </div>
            </>
          )}

          {estado.fase === 'resuelta' && jugada && (
            <div className={css.final}>
              <p className={`${juego.mensaje} ${jugada.desenlace === 'acierto' ? juego.mensajeAcierto : juego.mensajeFallo}`}>
                {MENSAJES[jugada.desenlace]}
              </p>
              <SerieResuelta serie={jugada.serie} acierto={jugada.desenlace === 'acierto'} />
              {jugada.desenlace !== 'acierto' && jugada.dada !== null && <p className={css.tuya}>Tú pusiste {jugada.dada}</p>}
              <button className="boton boton-principal" onClick={continuar}>
                {terminada ? 'Ver resultado ★' : 'Siguiente ronda →'}
              </button>
            </div>
          )}
        </div>

        <Teclado
          entrada={estado.entrada}
          bloqueado={estado.fase !== 'mostrando'}
          comprobarDesactivado={!puedeComprobar}
          onDigito={teclear}
          onBorrar={borrar}
          onComprobar={comprobar}
        />
      </section>
    </main>
  );
}

interface PropsBurbuja {
  numero: number;
  hueco: number;
  indice: number;
  ultimo: boolean;
  tiempo: TiempoNumero;
  onAparece: () => void;
  onRelevo: (indice: number) => void;
  onApagado: (indice: number) => void;
}

/**
 * Aparece de golpe y se va desvaneciendo durante `tiempo.duracionMs`.
 * Su animación es el reloj de la ronda: al empezar avisa con `onAparece`, al acabar con `onApagado`.
 * Dentro lleva otra animación, invisible, que avisa con `onRelevo` cuando toca que salga el siguiente.
 */
function Burbuja({ numero, hueco, indice, ultimo, tiempo, onAparece, onRelevo, onApagado }: PropsBurbuja) {
  const estilo = {
    '--x': `${COLUMNAS[hueco % COLUMNAS.length]}%`,
    '--y': `${FILAS[Math.floor(hueco / COLUMNAS.length) % FILAS.length]}%`,
    '--tono': tono(indice),
    '--duracion': `${tiempo.duracionMs}ms`,
  } as CSSProperties;

  return (
    <span
      className={`${css.burbuja} ${ultimo ? css.ultimo : ''}`}
      style={estilo}
      onAnimationStart={(e) => e.target === e.currentTarget && onAparece()}
      onAnimationEnd={(e) => e.target === e.currentTarget && onApagado(indice)}
    >
      {numero}
      {tiempo.relevoMs !== null && (
        <span
          className={css.relevo}
          style={{ '--relevo': `${tiempo.relevoMs}ms` } as CSSProperties}
          onAnimationEnd={() => onRelevo(indice)}
        />
      )}
    </span>
  );
}

/** Todos los números de la ronda y su suma: se ve siempre, se acierte o no. */
function SerieResuelta({ serie, acierto }: { serie: SerieFugaz; acierto: boolean }) {
  return (
    <div className={css.serie} aria-label={`${serie.numeros.join(' + ')} = ${serie.suma}`}>
      {serie.numeros.map((n, i) => (
        <span key={i} className={css.elemento}>
          {i > 0 && <span className={css.signo}>+</span>}
          <span className={css.cifra} style={{ '--tono': tono(i) } as CSSProperties}>
            {n}
          </span>
        </span>
      ))}
      <span className={css.elemento}>
        <span className={css.signo}>=</span>
        <span className={`${css.suma} ${acierto ? css.sumaAcierto : css.sumaFallo}`}>{serie.suma}</span>
      </span>
    </div>
  );
}
