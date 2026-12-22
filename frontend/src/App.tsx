import { useEffect, useState } from 'react';
import type { TipoReto } from './api/contratos';
import { mantenerServidorDespierto } from './api/cliente';
import type { ConfigFugaz } from './juego/fugaz';
import type { Resumen } from './juego/juego';
import { guardarConfigFugaz, guardarRango, leerConfigFugaz } from './progreso/progresoLocal';
import { JUEGO_FUGAZ, type JuegoConRango, juegoDe, JUEGOS, retoCon } from './progreso/retos';
import { PantallaConfigFugaz } from './pantallas/fugaz/PantallaConfigFugaz';
import { PantallaFugaz } from './pantallas/fugaz/PantallaFugaz';
import { Planeta } from './pantallas/fugaz/Planeta';
import { PantallaJuego } from './pantallas/juego/PantallaJuego';
import { PantallaMenu } from './pantallas/menu/PantallaMenu';
import { PantallaElegirRango } from './pantallas/rango/PantallaElegirRango';
import { type DatoResultado, PantallaResultado } from './pantallas/resultado/PantallaResultado';

/** De dónde viene un resultado: para «¡Otra vez!» y para su color. */
type Origen = { modo: 'reto'; reto: TipoReto } | { modo: 'fugaz'; config: ConfigFugaz };

// Pocas pantallas: no hace falta un router. `partida` fuerza una partida nueva al pulsar «¡Otra vez!».
type Pantalla =
  | { tipo: 'menu' }
  | { tipo: 'rango'; juego: JuegoConRango }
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
      {pantalla.tipo === 'menu' && (
        <PantallaMenu
          onElegir={jugar}
          onElegirRango={(juego) => setPantalla({ tipo: 'rango', juego })}
          onFugaz={() => setPantalla({ tipo: 'configFugaz' })}
        />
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
    </>
  );
}

/** Color y tercer dato del resultado según el modo. */
function presentacion(origen: Origen, resumen: Resumen): { color: string; tercerDato: DatoResultado } {
  if (origen.modo === 'reto') {
    const segundos = (resumen.tiempoMedioMs / 1000).toLocaleString('es', { maximumFractionDigits: 1 });
    return { color: JUEGOS[juegoDe(origen.reto)].color, tercerDato: { valor: `${segundos} s`, etiqueta: 'por problema' } };
  }
  const { velocidad, cantidad } = origen.config;
  const valor = (
    <>
      <Planeta planeta={velocidad} /> {cantidad}
    </>
  );
  return { color: JUEGO_FUGAZ.color, tercerDato: { valor, etiqueta: 'números' } };
}
