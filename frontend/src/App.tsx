import { useEffect, useState } from 'react';
import type { TipoReto } from './api/contratos';
import { calentarServidor } from './api/cliente';
import type { Resumen } from './juego/juego';
import { PantallaJuego } from './pantallas/juego/PantallaJuego';
import { PantallaMenu } from './pantallas/menu/PantallaMenu';
import { PantallaResultado } from './pantallas/resultado/PantallaResultado';

// Tres pantallas: no hace falta un router. `partida` fuerza una partida nueva al pulsar "Otra vez".
type Pantalla =
  | { tipo: 'menu' }
  | { tipo: 'juego'; reto: TipoReto; partida: number }
  | { tipo: 'resultado'; reto: TipoReto; resumen: Resumen };

export function App() {
  const [pantalla, setPantalla] = useState<Pantalla>({ tipo: 'menu' });

  useEffect(calentarServidor, []);

  const jugar = (reto: TipoReto) => setPantalla({ tipo: 'juego', reto, partida: Date.now() });
  const irAlMenu = () => setPantalla({ tipo: 'menu' });

  return (
    <>
      {pantalla.tipo === 'menu' && <PantallaMenu onElegir={jugar} />}

      {pantalla.tipo === 'juego' && (
        <PantallaJuego
          key={pantalla.partida}
          reto={pantalla.reto}
          onSalir={irAlMenu}
          onTerminar={(resumen) => setPantalla({ tipo: 'resultado', reto: pantalla.reto, resumen })}
        />
      )}

      {pantalla.tipo === 'resultado' && (
        <PantallaResultado
          reto={pantalla.reto}
          resumen={pantalla.resumen}
          onOtraVez={() => jugar(pantalla.reto)}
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
