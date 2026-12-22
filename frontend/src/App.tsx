import { useEffect, useState } from 'react';
import type { TipoReto } from './api/contratos';
import { mantenerServidorDespierto } from './api/cliente';
import type { ConfigFugaz } from './juego/fugaz';
import type { Resumen } from './juego/juego';
import { guardarConfigFugaz, leerConfigFugaz } from './progreso/progresoLocal';
import { COLOR_FUGAZ, infoReto } from './progreso/retos';
import { PantallaConfigFugaz } from './pantallas/fugaz/PantallaConfigFugaz';
import { PantallaFugaz } from './pantallas/fugaz/PantallaFugaz';
import { Planeta } from './pantallas/fugaz/Planeta';
import { PantallaJuego } from './pantallas/juego/PantallaJuego';
import { PantallaMenu } from './pantallas/menu/PantallaMenu';
import { type DatoResultado, PantallaResultado } from './pantallas/resultado/PantallaResultado';

/** De dónde viene un resultado: para «¡Otra vez!» y para su color. */
type Origen = { modo: 'reto'; reto: TipoReto } | { modo: 'fugaz'; config: ConfigFugaz };

// Pocas pantallas: no hace falta un router. `partida` fuerza una partida nueva al pulsar «¡Otra vez!».
type Pantalla =
  | { tipo: 'menu' }
  | { tipo: 'juego'; reto: TipoReto; partida: number }
  | { tipo: 'configFugaz' }
  | { tipo: 'fugaz'; config: ConfigFugaz; partida: number }
  | { tipo: 'resultado'; origen: Origen; resumen: Resumen };

export function App() {
  const [pantalla, setPantalla] = useState<Pantalla>({ tipo: 'menu' });

  useEffect(mantenerServidorDespierto, []);

  const jugar = (reto: TipoReto) => setPantalla({ tipo: 'juego', reto, partida: Date.now() });
  const jugarFugaz = (config: ConfigFugaz) => {
    guardarConfigFugaz(config);
    setPantalla({ tipo: 'fugaz', config, partida: Date.now() });
  };
  const irAlMenu = () => setPantalla({ tipo: 'menu' });

  return (
    <>
      {pantalla.tipo === 'menu' && <PantallaMenu onElegir={jugar} onFugaz={() => setPantalla({ tipo: 'configFugaz' })} />}

      {pantalla.tipo === 'juego' && (
        <PantallaJuego
          key={pantalla.partida}
          reto={pantalla.reto}
          onSalir={irAlMenu}
          onTerminar={(resumen) => setPantalla({ tipo: 'resultado', origen: { modo: 'reto', reto: pantalla.reto }, resumen })}
        />
      )}

      {pantalla.tipo === 'configFugaz' && <PantallaConfigFugaz inicial={leerConfigFugaz()} onJugar={jugarFugaz} onSalir={irAlMenu} />}

      {pantalla.tipo === 'fugaz' && (
        <PantallaFugaz
          key={pantalla.partida}
          config={pantalla.config}
          onSalir={irAlMenu}
          onTerminar={(resumen) => setPantalla({ tipo: 'resultado', origen: { modo: 'fugaz', config: pantalla.config }, resumen })}
        />
      )}

      {pantalla.tipo === 'resultado' && (
        <PantallaResultado
          {...presentacion(pantalla.origen, pantalla.resumen)}
          resumen={pantalla.resumen}
          onOtraVez={() => {
            const { origen } = pantalla;
            if (origen.modo === 'reto') jugar(origen.reto);
            else jugarFugaz(origen.config);
          }}
          onMenu={irAlMenu}
        />
      )}

      <div className="girar" role="alert">
        <span style={{ fontSize: 96 }}>↻</span>
        Gira la tablet para jugar
      </div>
    </>
  );
}

/** Color y tercer dato del resultado según el modo. */
function presentacion(origen: Origen, resumen: Resumen): { color: string; tercerDato: DatoResultado } {
  if (origen.modo === 'reto') {
    const segundos = (resumen.tiempoMedioMs / 1000).toLocaleString('es', { maximumFractionDigits: 1 });
    return { color: infoReto(origen.reto).color, tercerDato: { valor: `${segundos} s`, etiqueta: 'por problema' } };
  }
  const { velocidad, cantidad } = origen.config;
  const valor = (
    <>
      <Planeta planeta={velocidad} /> {cantidad}
    </>
  );
  return { color: COLOR_FUGAZ, tercerDato: { valor, etiqueta: 'números' } };
}
