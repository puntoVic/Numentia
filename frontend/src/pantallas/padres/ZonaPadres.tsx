import { Suspense, useState } from 'react';
import { leerConexion } from '../../cuenta/conexionLocal';
import { nadaGuardado } from '../../progreso/copiaLocal';
import { anadirNino, borrarTodo, cambiarDibujo, type Dibujo, leerNinos, type Nino, NOMBRES, quienJuega, quitarNino } from '../../progreso/ninosLocal';
import { estaInstalada } from '../../pwa/instalacion';
import { PantallaBienvenida } from '../bienvenida/PantallaBienvenida';
import { PantallaInstalar } from '../bienvenida/PantallaInstalar';
import type { Por } from '../cuenta/ZonaCuenta';
import { PantallaDibujo } from '../ninos/PantallaDibujo';
import { FichasNinos } from './FichasNinos';
import { PantallaCopia } from './PantallaCopia';
import { PantallaNinos } from './PantallaNinos';
import { PantallaPadres } from './PantallaPadres';
import { AvisosDeLaCuenta, BorrarloTodoConCuenta, QuitarConCuenta, ZonaCuenta } from './piezasDeLaCuenta';
import { PuertaPadres } from './PuertaPadres';
import { SobreNumentia } from './SobreNumentia';

type Vista =
  | { tipo: 'puerta'; luego: 'comoVa' | 'copia' }
  | { tipo: 'comoVa' }
  | { tipo: 'copia' }
  | { tipo: 'cuenta'; por: Por }
  | { tipo: 'ninos' }
  | { tipo: 'dibujo'; de: Nino | 'quienYaJugaba' | 'quienEmpieza' }
  | { tipo: 'quitar'; nino: Nino }
  | { tipo: 'queEs' }
  | { tipo: 'instalar'; sinEntrar: boolean }
  | { tipo: 'borrar' };

interface Props {
  /** Sin haber pasado de la puerta. */
  onVolver: () => void;
  onSalir: () => void;
  /** Ya no queda nada de nadie. */
  onBorrado: () => void;
}

/**
 * Detrás del número escrito con palabras: cómo va cada niño, quiénes juegan aquí, la copia de seguridad y borrarlo todo.
 * Instalar la app no lo pide: no enseña nada de nadie.
 */
export function ZonaPadres({ onVolver, onSalir, onBorrado }: Props) {
  const [vista, setVista] = useState<Vista>({ tipo: 'puerta', luego: 'comoVa' });
  const [visto, setVisto] = useState(() => quienJuega().id);
  const ninos = leerNinos();
  const nino = ninos.find((n) => n.id === visto) ?? ninos[0]!;
  const verComoVa = () => setVista({ tipo: 'comoVa' });
  const verNinos = () => setVista({ tipo: 'ninos' });
  const verCopia = () => setVista({ tipo: 'copia' });
  const irALaCuenta = (por: Por) => setVista({ tipo: 'cuenta', por });
  const conexion = __HAY_CUENTAS__ ? leerConexion() : null;

  switch (vista.tipo) {
    case 'puerta':
      return (
        <PuertaPadres
          pie={estaInstalada() ? undefined : { texto: 'Instalar la app', onClick: () => setVista({ tipo: 'instalar', sinEntrar: true }) }}
          onEntrar={() => setVista({ tipo: vista.luego })}
          onSalir={onVolver}
        />
      );

    case 'comoVa':
      return (
        <PantallaPadres
          key={nino.id}
          nino={nino.id}
          conCuenta={conexion !== null}
          avisos={
            conexion && (
              <Suspense>
                <AvisosDeLaCuenta onIr={irALaCuenta} />
              </Suspense>
            )
          }
          fichas={<FichasNinos ninos={ninos} visto={nino.id} onVer={setVisto} onGestionar={verNinos} />}
          pie={
            <SobreNumentia
              cuenta={
                !__HAY_CUENTAS__
                  ? undefined
                  : conexion
                    ? { titulo: 'Tu cuenta', detalle: conexion.correo ?? 'Todo se guarda solo', onClick: () => irALaCuenta({ tipo: 'cuenta' }) }
                    : { titulo: 'Guardar el progreso', detalle: 'Con tu correo o en un archivo', onClick: () => irALaCuenta({ tipo: 'guardar' }) }
              }
              onQueEs={() => setVista({ tipo: 'queEs' })}
              onInstalar={() => setVista({ tipo: 'instalar', sinEntrar: false })}
              onBorrar={() => setVista({ tipo: 'borrar' })}
            />
          }
          onCopia={verCopia}
          onSeguirAqui={__HAY_CUENTAS__ && !conexion ? () => irALaCuenta({ tipo: 'guardar' }) : verCopia}
          onSalir={onSalir}
        />
      );

    case 'copia':
      return <PantallaCopia conCuenta={conexion !== null} onVolver={verComoVa} onRecuperada={onSalir} />;

    case 'cuenta':
      return (
        <Suspense>
          <ZonaCuenta por={vista.por} onCopia={verCopia} onVolver={verComoVa} onSalir={onSalir} />
        </Suspense>
      );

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
      return conexion ? (
        <Suspense>
          <QuitarConCuenta nino={vista.nino} onQuitado={verNinos} onVolver={verNinos} />
        </Suspense>
      ) : (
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

    case 'queEs':
      return <PantallaBienvenida onVolver={verComoVa} />;

    case 'instalar':
      return (
        <PantallaInstalar
          onCopia={() => setVista(vista.sinEntrar ? { tipo: 'puerta', luego: 'copia' } : { tipo: 'copia' })}
          onVolver={() => (vista.sinEntrar ? setVista({ tipo: 'puerta', luego: 'comoVa' }) : verComoVa())}
        />
      );

    case 'borrar':
      return conexion ? (
        <Suspense>
          <BorrarloTodoConCuenta onCopia={verCopia} onBorrado={onBorrado} onVolver={verComoVa} />
        </Suspense>
      ) : (
        <PuertaPadres
          titulo="Borrarlo todo"
          orden="Se borra lo de todos los que juegan aquí. Sin una copia, no se puede recuperar. Si es lo que quieres, escribe:"
          volver="Volver sin borrar nada"
          pie={nadaGuardado() ? undefined : { texto: 'Guardar antes una copia', onClick: verCopia }}
          onEntrar={() => {
            borrarTodo();
            onBorrado();
          }}
          onSalir={verComoVa}
        />
      );
  }
}
