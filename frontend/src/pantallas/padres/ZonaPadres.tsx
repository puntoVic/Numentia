import { useState } from 'react';
import { anadirNino, cambiarDibujo, type Dibujo, leerNinos, type Nino, NOMBRES, quienJuega, quitarNino } from '../../progreso/ninosLocal';
import { PantallaDibujo } from '../ninos/PantallaDibujo';
import { FichasNinos } from './FichasNinos';
import { PantallaCopia } from './PantallaCopia';
import { PantallaNinos } from './PantallaNinos';
import { PantallaPadres } from './PantallaPadres';
import { PuertaPadres } from './PuertaPadres';

type Vista =
  | { tipo: 'puerta' }
  | { tipo: 'comoVa' }
  | { tipo: 'copia' }
  | { tipo: 'ninos' }
  | { tipo: 'dibujo'; de: Nino | 'quienYaJugaba' | 'quienEmpieza' }
  | { tipo: 'quitar'; nino: Nino };

interface Props {
  /** Sin haber pasado de la puerta. */
  onVolver: () => void;
  onSalir: () => void;
}

/** Detrás del número escrito con palabras: cómo va cada niño, quiénes juegan aquí y la copia de seguridad. */
export function ZonaPadres({ onVolver, onSalir }: Props) {
  const [vista, setVista] = useState<Vista>({ tipo: 'puerta' });
  const [visto, setVisto] = useState(() => quienJuega().id);
  const ninos = leerNinos();
  const nino = ninos.find((n) => n.id === visto) ?? ninos[0]!;
  const verComoVa = () => setVista({ tipo: 'comoVa' });
  const verNinos = () => setVista({ tipo: 'ninos' });

  switch (vista.tipo) {
    case 'puerta':
      return <PuertaPadres onEntrar={verComoVa} onSalir={onVolver} />;

    case 'comoVa':
      return (
        <PantallaPadres
          key={nino.id}
          nino={nino.id}
          fichas={<FichasNinos ninos={ninos} visto={nino.id} onVer={setVisto} onGestionar={verNinos} />}
          onCopia={() => setVista({ tipo: 'copia' })}
          onSalir={onSalir}
        />
      );

    case 'copia':
      return <PantallaCopia onVolver={verComoVa} onRecuperada={onSalir} />;

    case 'ninos':
      return (
        <PantallaNinos
          ninos={ninos}
          onDibujo={(de) => setVista({ tipo: 'dibujo', de })}
          onQuitar={(quien) => setVista({ tipo: 'quitar', nino: quien })}
          onAnadir={() => setVista({ tipo: 'dibujo', de: ninos.length === 1 ? 'quienYaJugaba' : 'quienEmpieza' })}
          onSalir={verComoVa}
        />
      );

    case 'dibujo': {
      const { de } = vista;
      if (de === 'quienEmpieza') {
        const anadir = (dibujo: Dibujo) => {
          anadirNino(dibujo);
          onSalir();
        };
        return <PantallaDibujo key={de} titulo="¿Y quien empieza?" explicacion="Que elija su dibujo. Empieza desde cero." onElegir={anadir} onSalir={verNinos} />;
      }

      // La primera vez que se añade a alguien, también elige quien ya jugaba: hasta ahora no le hacía falta un dibujo.
      const primera = de === 'quienYaJugaba';
      const { id, dibujo: suyo } = primera ? ninos[0]! : de;
      return (
        <PantallaDibujo
          key={id}
          titulo={primera ? 'Primero, quien ya jugaba' : 'Elige otro dibujo'}
          explicacion={primera ? 'Que elija su dibujo. Conserva todo lo que ha conseguido.' : 'Solo cambia el dibujo.'}
          suyo={suyo}
          onElegir={(dibujo) => {
            cambiarDibujo(id, dibujo);
            setVista(primera ? { tipo: 'dibujo', de: 'quienEmpieza' } : { tipo: 'ninos' });
          }}
          onSalir={verNinos}
        />
      );
    }

    case 'quitar':
      return (
        <PuertaPadres
          titulo={`Quitar a ${NOMBRES[vista.nino.dibujo]}`}
          orden="Se borra todo lo suyo: nivel, pegatinas y récords. No se puede recuperar. Si es lo que quieres, escribe:"
          volver="Volver sin quitar nada"
          onEntrar={() => {
            quitarNino(vista.nino.id);
            verNinos();
          }}
          onSalir={verNinos}
        />
      );
  }
}
