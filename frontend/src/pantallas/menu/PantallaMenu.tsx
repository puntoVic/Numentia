import { Children, type CSSProperties, type ReactNode, useEffect, useReducer } from 'react';
import type { TipoReto } from '../../api/contratos';
import { nubes } from '../../juego/duelo';
import { marcosDeEjemplo } from '../../juego/puntos';
import { retosQueFaltan } from '../../progreso/misionLocal';
import { leerNinos, NOMBRES, quienJuega } from '../../progreso/ninosLocal';
import { leerConfigFugaz, leerNivel, leerRango } from '../../progreso/progresoLocal';
import { PEGATINAS } from '../../progreso/pegatinas';
import { conseguidas, misionHecha, sinVer } from '../../progreso/recompensas';
import { diaDeHoy, leerRecompensas } from '../../progreso/recompensasLocal';
import { ejemploDe, type InfoJuego, JUEGO_FUGAZ, JUEGOS, type JuegoConRango, MISION, retoCon } from '../../progreso/retos';
import { Pegatina } from '../album/Pegatina';
import { PuntosNivel } from '../comun/PuntosNivel';
import { NubeDePuntos } from '../duelo/NubeDePuntos';
import { Planeta } from '../fugaz/Planeta';
import { MarcoDiez } from '../juego/MarcoDiez';
import { Robot } from '../maquina/Robot';
import { Retrato } from '../ninos/Retrato';
import css from './PantallaMenu.module.css';

interface Props {
  onMision: () => void;
  onElegir: (reto: TipoReto) => void;
  onElegirRango: (juego: JuegoConRango) => void;
  onFugaz: () => void;
  onAlbum: () => void;
  onPadres: () => void;
  onCambiarNino: () => void;
}

export function PantallaMenu({ onMision, onElegir, onElegirRango, onFugaz, onAlbum, onPadres, onCambiarNino }: Props) {
  const sumas = retoCon('SumasHasta', leerRango('SumasHasta'));
  const restas = retoCon('RestasHasta', leerRango('RestasHasta'));
  const fugaz = leerConfigFugaz();
  const conHermanos = leerNinos().length > 1;
  useAlVolver();

  return (
    <main className={css.menu}>
      <h1 className={css.oculto}>¿Qué practicamos hoy?</h1>
      <div className={`${css.cabecera} ${conHermanos ? css.conNino : ''}`}>
        {conHermanos && <BotonNino onClick={onCambiarNino} />}
        <FranjaMision onClick={onMision} />
        <BotonAlbum onClick={onAlbum} />
        <BotonPadres onClick={onPadres} />
      </div>

      <div className={css.grupos}>
        <Grupo titulo="Calcula">
          <TarjetaReto info={JUEGOS.AmigosDel10} reto="AmigosDel10" onClick={() => onElegir('AmigosDel10')} />
          <TarjetaReto info={JUEGOS.Dobles} reto="Dobles" onClick={() => onElegir('Dobles')} />
          <TarjetaReto info={JUEGOS.SumasHasta} reto={sumas} onClick={() => onElegirRango('SumasHasta')} />
          <TarjetaReto info={JUEGOS.RestasHasta} reto={restas} onClick={() => onElegirRango('RestasHasta')} />
          <Tarjeta
            info={JUEGO_FUGAZ}
            ejemplo="3 … 7 … 5"
            pie={
              <>
                <Planeta planeta={fugaz.velocidad} /> {fugaz.cantidad} números
              </>
            }
            onClick={onFugaz}
          />
        </Grupo>
        <Grupo titulo="Observa y descubre">
          <TarjetaReto info={JUEGOS.PuntosRelampago} reto="PuntosRelampago" onClick={() => onElegir('PuntosRelampago')} />
          <TarjetaReto info={JUEGOS.Balanza} reto="Balanza" onClick={() => onElegir('Balanza')} />
          <TarjetaReto info={JUEGOS.Duelo} reto="Duelo" onClick={() => onElegir('Duelo')} />
          <TarjetaReto info={JUEGOS.Maquina} reto="Maquina" onClick={() => onElegir('Maquina')} />
        </Grupo>
      </div>
    </main>
  );
}

/** Una fila de juegos parecidos. Con más de cinco, las tarjetas serían demasiado estrechas. */
const Grupo = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <section className={css.grupo}>
    <h2>{titulo}</h2>
    <div className={css.fila} style={{ '--cuantos': Children.count(children) } as CSSProperties}>
      {children}
    </div>
  </section>
);

/** Si la tablet se quedó en el menú desde ayer, al encenderla ya toca otra misión. */
function useAlVolver() {
  const [, repintar] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    document.addEventListener('visibilitychange', repintar);
    return () => document.removeEventListener('visibilitychange', repintar);
  }, []);
}

/** Siempre a la vista, en el sitio del título. Una al día: al terminarla deja de ser un botón hasta mañana. */
function FranjaMision({ onClick }: { onClick: () => void }) {
  if (misionHecha(leerRecompensas(), diaDeHoy())) {
    return (
      <p className={`${css.mision} ${css.misionHecha}`}>
        <Pegatina id="cohete" />
        <span className={css.misionTexto}>
          <strong>¡Misión cumplida!</strong>
          <span>Mañana te espera otra</span>
        </span>
      </p>
    );
  }

  const faltan = retosQueFaltan();
  if (faltan > 0) {
    return (
      <p className={`${css.mision} ${css.misionCerrada}`}>
        <Pegatina id="cohete" falta />
        <span className={css.misionTexto}>
          <strong>{MISION.titulo}</strong>
          <span>{faltan === 1 ? 'Prueba otro reto y se abre' : 'Prueba dos retos y se abre'}</span>
        </span>
      </p>
    );
  }

  return (
    <button className={css.mision} onClick={onClick}>
      <Pegatina id="cohete" />
      <span className={css.misionTexto}>
        <strong>{MISION.titulo}</strong>
        <span>{MISION.frase}</span>
      </span>
      <span className={css.empezar}>
        <span>Empezar</span>
      </span>
    </button>
  );
}

/** El ejemplo y los puntos son los del nivel actual del niño: lo que se ve es lo que se va a encontrar. */
function TarjetaReto({ info, reto, onClick }: { info: InfoJuego; reto: TipoReto; onClick: () => void }) {
  const nivel = leerNivel(reto);
  return (
    <Tarjeta
      info={info}
      ejemplo={dibujoDe(reto, nivel) ?? ejemploDe(reto, nivel)}
      pie={<PuntosNivel nivel={nivel} />}
      onClick={onClick}
    />
  );
}

/** Lo que en el juego se ve dibujado, dibujado también aquí. */
function dibujoDe(reto: TipoReto, nivel: number): ReactNode {
  switch (reto) {
    case 'PuntosRelampago':
      return <EjemploPuntos nivel={nivel} />;
    case 'Duelo':
      return nivel === 1 ? <EjemploNubes /> : null;
    case 'Maquina':
      return <EjemploMaquina nivel={nivel} />;
    default:
      return null;
  }
}

const NUBES = nubes([
  { a: 5, operador: 'Suma', b: 0 },
  { a: 9, operador: 'Suma', b: 0 },
]);

const EjemploNubes = () => (
  <span className={`${css.dibujo} ${css.nubes}`} aria-hidden="true">
    <NubeDePuntos nube={NUBES[0]} /> ? <NubeDePuntos nube={NUBES[1]} />
  </span>
);

const EjemploPuntos = ({ nivel }: { nivel: number }) => (
  <span className={css.dibujo} aria-hidden="true">
    {marcosDeEjemplo(nivel).map((marco, i) => (
      <MarcoDiez key={i} huecos={marco.map((punto) => ({ punto }))} />
    ))}
  </span>
);

/** «3 → 5», con la máquina en el lugar de la flecha. */
function EjemploMaquina({ nivel }: { nivel: number }) {
  const [entra, sale] = ejemploDe('Maquina', nivel).split(' → ');
  return (
    <span className={`${css.dibujo} ${css.robot}`} aria-hidden="true">
      {entra} <Robot /> {sale}
    </span>
  );
}

/** No es un juego: arriba y en color de noche, para que no se confunda con ellos. En el móvil queda solo el dibujo. */
function BotonAlbum({ onClick }: { onClick: () => void }) {
  const recompensas = leerRecompensas();
  const tiene = conseguidas(recompensas);
  const nuevas = sinVer(recompensas);
  // Una nueva, si la hay; si no, la que tenga más al final del álbum. Sin ninguna, la primera que se suele conseguir.
  const muestra = nuevas[0] ?? tiene[tiene.length - 1];

  return (
    <button className={css.album} onClick={onClick}>
      <Pegatina id={muestra ?? 'sol'} falta={!muestra} />
      <span className={css.albumTexto}>
        <strong>Mi álbum</strong>
        {nuevas.length > 0 ? (
          <span className={css.nuevas}>{nuevas.length === 1 ? '¡1 nueva!' : `¡${nuevas.length} nuevas!`}</span>
        ) : (
          <span>
            {tiene.length} de {PEGATINAS.length}
          </span>
        )}
      </span>
      {nuevas.length > 0 && (
        <span className={css.globo} aria-hidden="true">
          {nuevas.length}
        </span>
      )}
    </button>
  );
}

/** Quién está jugando. Si no es él, lo cambia de un toque. */
function BotonNino({ onClick }: { onClick: () => void }) {
  const { dibujo } = quienJuega();
  return (
    <button className={css.nino} onClick={onClick} aria-label={`Juega ${NOMBRES[dibujo]}. Cambiar`}>
      <Retrato dibujo={dibujo} />
      <span>{NOMBRES[dibujo]}</span>
    </button>
  );
}

/** Pequeño y en blanco: no es para el niño. */
const BotonPadres = ({ onClick }: { onClick: () => void }) => (
  <button className={css.padres} onClick={onClick}>
    <svg viewBox="0 0 40 32" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
      <circle cx="14" cy="9" r="6" />
      <path d="M3 29c0-7 5-11 11-11 3 0 5.5 1 7.5 2.5" />
      <circle cx="29" cy="17" r="4.5" />
      <path d="M21.5 30c0-4.5 3.3-7 7.5-7s7.5 2.5 7.5 7" />
    </svg>
    Padres
  </button>
);

/** «13 − ? = 7» o «667 + 258». Los de «La balanza» son más largos y van con la letra más pequeña. */
const LARGO_NORMAL = 10;

interface PropsTarjeta {
  info: InfoJuego;
  ejemplo: ReactNode;
  pie: ReactNode;
  onClick: () => void;
}

/** Todos los juegos se presentan igual: un ejemplo, el nombre, qué hay que hacer y por dónde va el niño. */
function Tarjeta({ info, ejemplo, pie, onClick }: PropsTarjeta) {
  return (
    <button className={css.tarjeta} style={{ '--color': info.color } as CSSProperties} onClick={onClick}>
      <span className={`${css.ejemplo} ${typeof ejemplo === 'string' && ejemplo.length > LARGO_NORMAL ? css.ejemploLargo : ''}`}>{ejemplo}</span>
      <span className={css.nombre}>{info.titulo}</span>
      <span className={css.frase}>{info.frase}</span>
      <span className={css.pie}>{pie}</span>
    </button>
  );
}
