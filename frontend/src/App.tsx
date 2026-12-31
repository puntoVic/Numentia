import { type ComponentProps, type ComponentType, type ReactNode, Suspense, useEffect, useState } from 'react';
import type { TipoReto } from './api/contratos';
import { mantenerServidorDespierto } from './api/cliente';
import { useCuenta } from './cuenta/useCuenta';
import type { ConfigFugaz } from './juego/fugaz';
import { type Respuesta, type Resumen, resumir } from './juego/juego';
import { useReservas } from './juego/reponer';
import { sonarSubidaNivel } from './juego/sonidos';
import { apuntarBienvenida, hayQueDarLaBienvenida } from './progreso/bienvenidaLocal';
import { elegirNino, hayQuePreguntar, leerNinos } from './progreso/ninosLocal';
import type { IdPegatina } from './progreso/pegatinas';
import { guardarConfigFugaz, guardarRango, leerConfigFugaz } from './progreso/progresoLocal';
import { conseguidas, type MarcaRecord, marcarVistas, type Recompensas, sinVer, terminarFugaz, terminarMision, terminarReto } from './progreso/recompensas';
import { diaDeHoy, guardarRecompensas, leerRecompensas, pedirQueNoSeBorre } from './progreso/recompensasLocal';
import { JUEGO_FUGAZ, type JuegoConRango, juegoDe, JUEGOS, MISION, retoCon } from './progreso/retos';
import { PantallaAlbum } from './pantallas/album/PantallaAlbum';
import { PantallaBalanza } from './pantallas/balanza/PantallaBalanza';
import { PantallaBienvenida } from './pantallas/bienvenida/PantallaBienvenida';
import { PantallaInstalar } from './pantallas/bienvenida/PantallaInstalar';
import { PantallaDuelo } from './pantallas/duelo/PantallaDuelo';
import { PantallaConfigFugaz } from './pantallas/fugaz/PantallaConfigFugaz';
import { PantallaFugaz } from './pantallas/fugaz/PantallaFugaz';
import { Planeta } from './pantallas/fugaz/Planeta';
import { PantallaJuego } from './pantallas/juego/PantallaJuego';
import { PantallaMenu } from './pantallas/menu/PantallaMenu';
import { PantallaMision } from './pantallas/juego/PantallaMision';
import { PantallaQuien } from './pantallas/ninos/PantallaQuien';
import { usePausaLarga } from './pantallas/ninos/usePausaLarga';
import { ZonaCuenta } from './pantallas/padres/piezasDeLaCuenta';
import { ZonaPadres } from './pantallas/padres/ZonaPadres';
import { PantallaMaquina } from './pantallas/maquina/PantallaMaquina';
import { PantallaPuntos } from './pantallas/puntos/PantallaPuntos';
import { PantallaElegirRango } from './pantallas/rango/PantallaElegirRango';
import { type DatoResultado, PantallaResultado } from './pantallas/resultado/PantallaResultado';
import { useActualizacion } from './pwa/actualizacion';

/** De dónde viene un resultado: para «¡Otra vez!», para su color y para sus datos. */
type Origen =
  | { modo: 'reto'; reto: TipoReto; seguidos: number; record: MarcaRecord }
  | { modo: 'fugaz'; config: ConfigFugaz; record: MarcaRecord | null }
  | { modo: 'mision'; terminadas: number };

// Pocas pantallas: no hace falta un router. `partida` fuerza una partida nueva al pulsar «¡Otra vez!».
// `antes` son las pegatinas que ya tenía al empezar: las que sobren al terminar se han ganado en la partida.
type Pantalla =
  | { tipo: 'bienvenida' }
  | { tipo: 'instalar' }
  | { tipo: 'entrar' }
  | { tipo: 'quien' }
  | { tipo: 'menu' }
  | { tipo: 'rango'; juego: JuegoConRango }
  | { tipo: 'album'; conseguidas: IdPegatina[]; nuevas: IdPegatina[] }
  | { tipo: 'padres' }
  | { tipo: 'juego'; reto: TipoReto; partida: number; antes: IdPegatina[] }
  | { tipo: 'mision'; antes: IdPegatina[] }
  | { tipo: 'configFugaz' }
  | { tipo: 'fugaz'; config: ConfigFugaz; partida: number; antes: IdPegatina[] }
  | { tipo: 'resultado'; origen: Origen; resumen: Resumen; pegatinas: IdPegatina[] };

/** Al abrir la app, y al borrarlo todo. */
const laPrimera = (): Pantalla => ({ tipo: hayQuePreguntar() ? 'quien' : hayQueDarLaBienvenida() ? 'bienvenida' : 'menu' });

/** Donde se puede cambiar lo que hay debajo sin interrumpir a nadie. */
const esDelMenu = ({ tipo }: Pantalla): boolean => tipo === 'menu' || tipo === 'quien' || tipo === 'bienvenida';

export function App() {
  const [pantalla, setPantalla] = useState<Pantalla>(laPrimera);
  const jugando = pantalla.tipo === 'juego' || pantalla.tipo === 'mision' || pantalla.tipo === 'fugaz';
  const enElMenu = esDelMenu(pantalla);
  const preguntarQuien = () => setPantalla({ tipo: 'quien' });

  useEffect(mantenerServidorDespierto, []);
  useActualizacion(enElMenu);
  useReservas(jugando || pantalla.tipo === 'quien'); // Hasta que no se sabe quién juega, no se sabe qué preparar.
  usePausaLarga(jugando || pantalla.tipo === 'resultado', preguntarQuien);
  // Con lo que llega de otro dispositivo puede haber más niños, o ya no hacer falta la bienvenida.
  useCuenta(jugando, enElMenu, () => setPantalla((p) => (p.tipo === 'quien' ? { ...p } : esDelMenu(p) ? laPrimera() : p)));

  const jugar = (reto: TipoReto) =>
    setPantalla({ tipo: 'juego', reto, partida: Date.now(), antes: conseguidas(leerRecompensas()) });
  const jugarFugaz = (config: ConfigFugaz) => {
    guardarConfigFugaz(config);
    setPantalla({ tipo: 'fugaz', config, partida: Date.now(), antes: conseguidas(leerRecompensas()) });
  };

  const abrirAlbum = () => {
    const recompensas = leerRecompensas();
    const nuevas = sinVer(recompensas);
    guardarRecompensas(marcarVistas(recompensas, nuevas));
    setPantalla({ tipo: 'album', conseguidas: conseguidas(recompensas), nuevas });
  };

  /** Guarda lo que deja la partida y enseña el resultado, con las pegatinas ganadas en ella. */
  const mostrarResultado = (recompensas: Recompensas, origen: Origen, resumen: Resumen, antes: IdPegatina[]) => {
    const pegatinas = conseguidas(recompensas).filter((id) => !antes.includes(id));
    guardarRecompensas(marcarVistas(recompensas, pegatinas));
    pedirQueNoSeBorre();
    if (pegatinas.length > 0) {
      sonarSubidaNivel();
    }
    setPantalla({ tipo: 'resultado', origen, resumen, pegatinas });
  };

  const terminarPartida = (reto: TipoReto, respuestas: readonly Respuesta[], antes: IdPegatina[]) => {
    const { recompensas, seguidos, record } = terminarReto(leerRecompensas(), reto, respuestas.map((r) => r.correcta), diaDeHoy());
    mostrarResultado(recompensas, { modo: 'reto', reto, seguidos, record }, resumir(respuestas), antes);
  };

  const terminarPartidaFugaz = (config: ConfigFugaz, resumen: Resumen, antes: IdPegatina[]) => {
    const { recompensas, record } = terminarFugaz(leerRecompensas(), config, resumen.aciertos, diaDeHoy());
    mostrarResultado(recompensas, { modo: 'fugaz', config, record }, resumen, antes);
  };

  const terminarLaMision = (respuestas: readonly Respuesta[], antes: IdPegatina[]) => {
    const recompensas = terminarMision(leerRecompensas(), diaDeHoy());
    mostrarResultado(recompensas, { modo: 'mision', terminadas: recompensas.misiones.total }, resumir(respuestas), antes);
  };

  const irAlMenu = () => setPantalla({ tipo: 'menu' });

  const empezar = () => {
    apuntarBienvenida();
    irAlMenu();
  };

  /** Con lo de su cuenta ya aquí, puede que haya que preguntar quién juega. */
  const yaHaEntrado = () => {
    apuntarBienvenida();
    setPantalla(laPrimera());
  };

  /** La misión no se repite: mañana hay otra. */
  const otraVez = (origen: Origen) =>
    origen.modo === 'mision' ? undefined : () => (origen.modo === 'reto' ? jugar(origen.reto) : jugarFugaz(origen.config));

  return (
    <>
      {pantalla.tipo === 'bienvenida' && (
        <PantallaBienvenida
          onEmpezar={empezar}
          onInstalar={() => setPantalla({ tipo: 'instalar' })}
          onEntrar={() => setPantalla({ tipo: 'entrar' })}
        />
      )}

      {pantalla.tipo === 'instalar' && <PantallaInstalar onEmpezar={empezar} onVolver={() => setPantalla({ tipo: 'bienvenida' })} />}

      {pantalla.tipo === 'entrar' && (
        <Suspense>
          <ZonaCuenta por={{ tipo: 'correo' }} onVolver={() => setPantalla(laPrimera())} onSalir={yaHaEntrado} />
        </Suspense>
      )}

      {pantalla.tipo === 'quien' && (
        <PantallaQuien
          onElegir={(id) => {
            elegirNino(id);
            irAlMenu();
          }}
        />
      )}

      {pantalla.tipo === 'menu' && (
        <PantallaMenu
          onMision={() => setPantalla({ tipo: 'mision', antes: conseguidas(leerRecompensas()) })}
          onElegir={jugar}
          onElegirRango={(juego) => setPantalla({ tipo: 'rango', juego })}
          onFugaz={() => setPantalla({ tipo: 'configFugaz' })}
          onAlbum={abrirAlbum}
          onPadres={() => setPantalla({ tipo: 'padres' })}
          onCambiarNino={preguntarQuien}
        />
      )}

      {pantalla.tipo === 'padres' && (
        // El adulto devuelve la tablet, y puede que no a quien la tenía.
        <ZonaPadres
          onVolver={irAlMenu}
          onSalir={() => (leerNinos().length > 1 ? preguntarQuien() : irAlMenu())}
          onBorrado={() => setPantalla(laPrimera())}
        />
      )}

      {pantalla.tipo === 'album' && (
        <PantallaAlbum conseguidas={pantalla.conseguidas} nuevas={pantalla.nuevas} onSalir={irAlMenu} />
      )}

      {pantalla.tipo === 'rango' && (
        <PantallaElegirRango
          juego={pantalla.juego}
          onElegir={(rango) => {
            guardarRango(pantalla.juego, rango);
            jugar(retoCon(pantalla.juego, rango));
          }}
          onSalir={irAlMenu}
        />
      )}

      {pantalla.tipo === 'juego' && (
        <Reto
          key={pantalla.partida}
          reto={pantalla.reto}
          onSalir={irAlMenu}
          onTerminar={(respuestas) => terminarPartida(pantalla.reto, respuestas, pantalla.antes)}
        />
      )}

      {pantalla.tipo === 'mision' && (
        <PantallaMision onSalir={irAlMenu} onTerminar={(respuestas) => terminarLaMision(respuestas, pantalla.antes)} />
      )}

      {pantalla.tipo === 'configFugaz' && <PantallaConfigFugaz inicial={leerConfigFugaz()} onJugar={jugarFugaz} onSalir={irAlMenu} />}

      {pantalla.tipo === 'fugaz' && (
        <PantallaFugaz
          key={pantalla.partida}
          config={pantalla.config}
          onSalir={irAlMenu}
          onTerminar={(resumen) => terminarPartidaFugaz(pantalla.config, resumen, pantalla.antes)}
        />
      )}

      {pantalla.tipo === 'resultado' && (
        <PantallaResultado
          {...presentacion(pantalla.origen, pantalla.resumen)}
          resumen={pantalla.resumen}
          pegatinas={pantalla.pegatinas}
          onOtraVez={otraVez(pantalla.origen)}
          onMenu={irAlMenu}
        />
      )}
    </>
  );
}

/** Los retos que no se juegan leyendo una cuenta y tecleando el resultado. */
const CON_PANTALLA_PROPIA: Partial<Record<TipoReto, ComponentType<Omit<ComponentProps<typeof PantallaJuego>, 'reto'>>>> = {
  PuntosRelampago: PantallaPuntos,
  Balanza: PantallaBalanza,
  Duelo: PantallaDuelo,
  Maquina: PantallaMaquina,
};

function Reto({ reto, ...resto }: ComponentProps<typeof PantallaJuego>) {
  const Propia = CON_PANTALLA_PROPIA[reto];
  return Propia ? <Propia {...resto} /> : <PantallaJuego reto={reto} {...resto} />;
}

type Presentacion = Pick<ComponentProps<typeof PantallaResultado>, 'color' | 'titulo' | 'datos' | 'despues'>;

/** Lo que cambia del resultado según el modo. El tiempo no se enseña: invitaría a correr en vez de pensar. */
function presentacion(origen: Origen, resumen: Resumen): Presentacion {
  if (origen.modo === 'reto') {
    return {
      color: JUEGOS[juegoDe(origen.reto)].color,
      datos: [{ valor: origen.seguidos, etiqueta: 'seguidos' }, datoRecord(origen.record, origen.record.valor)],
    };
  }

  if (origen.modo === 'mision') {
    return {
      color: MISION.color,
      titulo: '¡Misión cumplida!',
      datos: [{ valor: origen.terminadas, etiqueta: origen.terminadas === 1 ? 'misión' : 'misiones' }],
      despues: 'Mañana te espera otra',
    };
  }

  const { config, record } = origen;
  const numeros = (cantidad: number) => (
    <>
      <Planeta planeta={config.velocidad} /> {cantidad}
    </>
  );
  return {
    color: JUEGO_FUGAZ.color,
    datos: [
      { valor: numeros(config.cantidad), etiqueta: 'números' },
      record ? datoRecord(record, numeros(record.valor)) : { valor: resumen.rachaMaxima, etiqueta: 'seguidos' },
    ],
  };
}

const datoRecord = ({ nuevo }: MarcaRecord, valor: ReactNode): DatoResultado => ({
  valor,
  etiqueta: nuevo ? '¡nuevo récord!' : 'tu récord',
  destacado: nuevo,
});
