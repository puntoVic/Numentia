import type { CSSProperties, ReactNode } from 'react';
import type { TipoReto } from '../../api/contratos';
import { leerConfigFugaz, leerNivel, leerRango } from '../../progreso/progresoLocal';
import { type IdPegatina, PEGATINAS } from '../../progreso/pegatinas';
import { conseguidas, sinVer } from '../../progreso/recompensas';
import { leerRecompensas } from '../../progreso/recompensasLocal';
import { ejemploDe, type InfoJuego, JUEGO_FUGAZ, JUEGOS, type JuegoConRango, retoCon } from '../../progreso/retos';
import { Pegatina } from '../album/Pegatina';
import { PuntosNivel } from '../comun/PuntosNivel';
import { Planeta } from '../fugaz/Planeta';
import css from './PantallaMenu.module.css';

interface Props {
  onElegir: (reto: TipoReto) => void;
  onElegirRango: (juego: JuegoConRango) => void;
  onFugaz: () => void;
  onAlbum: () => void;
}

export function PantallaMenu({ onElegir, onElegirRango, onFugaz, onAlbum }: Props) {
  const sumas = retoCon('SumasHasta', leerRango('SumasHasta'));
  const restas = retoCon('RestasHasta', leerRango('RestasHasta'));
  const fugaz = leerConfigFugaz();

  return (
    <main className={css.menu}>
      <h1 className={css.titulo}>¿Qué practicamos hoy?</h1>

      <div className={css.rejilla}>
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
        <TarjetaAlbum onClick={onAlbum} />
      </div>
    </main>
  );
}

/** El ejemplo y los puntos son los del nivel actual del niño: lo que se ve es lo que se va a encontrar. */
function TarjetaReto({ info, reto, onClick }: { info: InfoJuego; reto: TipoReto; onClick: () => void }) {
  const nivel = leerNivel(reto);
  return <Tarjeta info={info} ejemplo={ejemploDe(reto, nivel)} pie={<PuntosNivel nivel={nivel} />} onClick={onClick} />;
}

/** Lo que se enseña mientras no tiene ninguna: las primeras que se suelen conseguir. */
const PRIMERAS: readonly IdPegatina[] = ['sol', 'satelite', 'estrellaFugaz'];

/** No es un juego: en color de noche, para que no se confunda con ellos. */
function TarjetaAlbum({ onClick }: { onClick: () => void }) {
  const recompensas = leerRecompensas();
  const tiene = conseguidas(recompensas);
  const nuevas = sinVer(recompensas);
  // Las nuevas primero, y después las demás.
  const muestra = [...nuevas, ...tiene.filter((id) => !nuevas.includes(id))].slice(0, PRIMERAS.length);

  return (
    <button className={`${css.tarjeta} ${css.album}`} onClick={onClick}>
      <span className={css.ejemplo}>
        {(muestra.length > 0 ? muestra : PRIMERAS).map((id) => (
          <Pegatina key={id} id={id} falta={muestra.length === 0} />
        ))}
      </span>
      <span className={css.nombre}>Mi álbum</span>
      <span className={css.frase}>Tus pegatinas del espacio</span>
      <span className={css.pie}>
        {nuevas.length > 0 && <span className={css.nuevas}>{nuevas.length === 1 ? '¡1 nueva!' : `¡${nuevas.length} nuevas!`}</span>}
        {tiene.length} de {PEGATINAS.length}
      </span>
    </button>
  );
}

interface PropsTarjeta {
  info: InfoJuego;
  ejemplo: string;
  pie: ReactNode;
  onClick: () => void;
}

/** Todos los juegos se presentan igual: un ejemplo, el nombre, qué hay que hacer y por dónde va el niño. */
function Tarjeta({ info, ejemplo, pie, onClick }: PropsTarjeta) {
  return (
    <button className={css.tarjeta} style={{ '--color': info.color } as CSSProperties} onClick={onClick}>
      <span className={css.ejemplo}>{ejemplo}</span>
      <span className={css.nombre}>{info.titulo}</span>
      <span className={css.frase}>{info.frase}</span>
      <span className={css.pie}>{pie}</span>
    </button>
  );
}
