import { useState } from 'react';
import { borrarCuenta } from '../../api/cuenta';
import { leerConexion, olvidarConexion } from '../../cuenta/conexionLocal';
import { borrarDeLaCuenta, estaAqui, type NinoDeLaLista } from '../../cuenta/ninosDeLaCuenta';
import { conSesion } from '../../cuenta/sesion';
import { aSolas } from '../../cuenta/sincronizar';
import { nadaGuardado } from '../../progreso/copiaLocal';
import { leerNinos, NOMBRES } from '../../progreso/ninosLocal';
import { dibujoConocido, Marco } from '../comun/Tarjetas';
import tarjetas from '../comun/Tarjetas.module.css';
import { PuertaPadres } from '../padres/PuertaPadres';
import css from './Cuenta.module.css';
import { Esperando, type Mensaje, Una } from './Estado';
import { PantallaElegirNino, PantallaElegirTodo, PantallaHecho, PantallaTraer, PantallaYaSeGuarda } from './PantallaElegir';
import { PantallaCodigo, PantallaCorreo } from './PantallaEntrar';
import { PantallaTuCuenta } from './PantallaTuCuenta';
import { porQueNo } from './textos';

/** Por dónde se entra, desde «Padres». */
export type Por = { tipo: 'guardar' } | { tipo: 'correo' } | { tipo: 'cuenta' } | { tipo: 'elegirTodo' } | { tipo: 'elegirNino'; id: number };

type Vista =
  | Exclude<Por, { tipo: 'cuenta' }>
  | { tipo: 'cuenta'; mensaje?: Mensaje }
  | { tipo: 'codigo'; correo: string; peticion: string }
  | { tipo: 'yaSeGuarda' }
  | { tipo: 'traer' }
  | { tipo: 'hecho' }
  | { tipo: 'borrarNino'; quien: NinoDeLaLista }
  | { tipo: 'borrarCuenta' }
  | { tipo: 'confirmarBorrarCuenta' }
  | { tipo: 'borrando' }
  | { tipo: 'cuentaBorrada' };

export interface PropsZonaCuenta {
  por: Por;
  /** La otra forma de no perderlo. Solo se ofrece entrando por «guardar». */
  onCopia?: () => void;
  onVolver: () => void;
  /** Para seguir jugando. */
  onSalir: () => void;
}

/** Guardar el progreso con un correo. Se carga aparte: quien no tiene cuenta no la necesita. */
export function ZonaCuenta({ por, onCopia, onVolver, onSalir }: PropsZonaCuenta) {
  const [vista, setVista] = useState<Vista>(por);
  const [correo, setCorreo] = useState(() => leerConexion()?.correo ?? '');
  const verCuenta = (mensaje?: Mensaje) => setVista({ tipo: 'cuenta', ...(mensaje && { mensaje }) });
  const alPedir = (cual: string, peticion: string) => {
    setCorreo(cual);
    setVista({ tipo: 'codigo', correo: cual, peticion });
  };

  const borrarNino = async (quien: NinoDeLaLista) => {
    setVista({ tipo: 'borrando' });
    const nombre = NOMBRES[dibujoConocido(quien.nino)];
    try {
      const borrado = await borrarDeLaCuenta(quien);
      verCuenta(
        borrado
          ? { bien: true, texto: `${nombre} ya no está en tu cuenta. En los demás dispositivos se quita la próxima vez que se abra la app con internet.` }
          : { bien: false, texto: `Alguien acaba de jugar con ${nombre} en otro dispositivo, y no se ha borrado nada. Mira lo que hay ahora antes de decidir.` },
      );
    } catch (error) {
      verCuenta({ bien: false, texto: porQueNo(error) });
    }
  };

  const borrarLaCuenta = async () => {
    setVista({ tipo: 'borrando' });
    try {
      await aSolas(() => conSesion(borrarCuenta));
      olvidarConexion();
      setVista({ tipo: 'cuentaBorrada' });
    } catch (error) {
      verCuenta({ bien: false, texto: porQueNo(error) });
    }
  };

  switch (vista.tipo) {
    case 'guardar':
      return <PantallaGuardar onCorreo={() => setVista({ tipo: 'correo' })} onCopia={onCopia} onVolver={onVolver} />;

    case 'correo':
      return <PantallaCorreo correo={correo} onPedido={alPedir} onVolver={() => (por.tipo === 'correo' ? onVolver() : setVista(por))} />;

    case 'codigo':
      return (
        <PantallaCodigo
          correo={vista.correo}
          peticion={vista.peticion}
          onPedido={alPedir}
          onDentro={(porElegir) => setVista({ tipo: porElegir ? 'elegirTodo' : nadaGuardado() ? 'traer' : 'yaSeGuarda' })}
          onVolver={() => setVista({ tipo: 'correo' })}
        />
      );

    case 'yaSeGuarda':
      return <PantallaYaSeGuarda onSeguir={onSalir} />;

    case 'traer':
      return <PantallaTraer onTraido={() => setVista({ tipo: 'hecho' })} onSeguir={onSalir} />;

    case 'elegirTodo':
      return <PantallaElegirTodo onElegido={() => setVista({ tipo: 'hecho' })} onVolver={onVolver} />;

    case 'elegirNino':
      return <PantallaElegirNino key={vista.id} id={vista.id} onElegido={() => setVista({ tipo: 'hecho' })} onVolver={onVolver} />;

    case 'hecho':
      // Si se eligió por un niño puede quedar otro por elegir: se vuelve a «Cómo va», que lo dice.
      return <PantallaHecho onSeguir={por.tipo === 'elegirNino' ? onVolver : onSalir} />;

    case 'cuenta':
      return (
        <PantallaTuCuenta
          mensaje={vista.mensaje}
          onEntrar={() => setVista({ tipo: 'correo' })}
          onElegirTodo={() => setVista({ tipo: 'elegirTodo' })}
          onElegirNino={(id) => setVista({ tipo: 'elegirNino', id })}
          onBorrarNino={(quien) => setVista({ tipo: 'borrarNino', quien })}
          onBorrarCuenta={() => setVista({ tipo: 'borrarCuenta' })}
          onVolver={onVolver}
        />
      );

    case 'borrarNino': {
      const { quien } = vista;
      const quedaVacio = estaAqui(quien) && leerNinos().length === 1;
      return (
        <PuertaPadres
          titulo={`Borrar de la cuenta a ${NOMBRES[dibujoConocido(quien.nino)]}`}
          orden={`Se borra lo suyo de tu cuenta y de todos los dispositivos: nivel, pegatinas y récords. ${
            quedaVacio ? 'Aquí se vuelve a empezar de cero. ' : ''
          }No se puede recuperar. Si es lo que quieres, escribe:`}
          volver="Volver sin borrar nada"
          onEntrar={() => void borrarNino(quien)}
          onSalir={() => verCuenta()}
        />
      );
    }

    case 'borrarCuenta':
      return (
        <Una titulo="Borrar la cuenta" onVolver={() => verCuenta()}>
          <p>
            Se borran de nuestro servidor <strong>tu correo y el progreso de todos</strong>, ahora mismo y sin vuelta atrás.
          </p>
          <p>Lo que hay en este dispositivo se queda, y se puede seguir jugando. Ya no se guardará en otro sitio.</p>
          <button className={`${tarjetas.boton} ${css.peligro}`} onClick={() => setVista({ tipo: 'confirmarBorrarCuenta' })}>
            Borrar la cuenta
          </button>
          <button className={tarjetas.boton} onClick={() => verCuenta()}>
            No, dejarla como está
          </button>
        </Una>
      );

    case 'confirmarBorrarCuenta':
      return (
        <PuertaPadres
          titulo="Borrar la cuenta"
          orden="No se puede recuperar. Si es lo que quieres, escribe:"
          volver="Volver sin borrar nada"
          onEntrar={() => void borrarLaCuenta()}
          onSalir={() => verCuenta()}
        />
      );

    case 'borrando':
      return <Esperando titulo="Un momento" texto="Borrando…" />;

    case 'cuentaBorrada':
      return (
        <Una titulo="Cuenta borrada">
          <p className={tarjetas.bien}>Ya no guardamos nada tuyo. En este dispositivo todo sigue igual.</p>
          <button className={`${tarjetas.boton} ${tarjetas.principal}`} onClick={onVolver}>
            Seguir
          </button>
        </Una>
      );
  }
}

/** Las dos formas de no perderlo. */
const PantallaGuardar = ({ onCorreo, onCopia, onVolver }: { onCorreo: () => void; onCopia: (() => void) | undefined; onVolver: () => void }) => (
  <Marco titulo="Guardar el progreso" onVolver={onVolver}>
    <div className={tarjetas.tarjetas}>
      <section className={tarjetas.tarjeta}>
        <h2>Que se guarde solo</h2>
        <p>Entra con tu correo. El progreso se guarda al acabar cada partida, y lo tendrás también en otros dispositivos.</p>
        <button className={`${tarjetas.boton} ${tarjetas.principal}`} onClick={onCorreo}>
          Entrar con tu correo
          <small>Sin contraseña. Es gratis</small>
        </button>
        <p className={tarjetas.nota}>No es obligatorio: sin cuenta se juega igual.</p>
      </section>
      <section className={tarjetas.tarjeta}>
        <h2>En un archivo</h2>
        <p>Una copia que guardas tú donde quieras. No pasa por nosotros, y hay que acordarse de hacerla.</p>
        <button className={tarjetas.boton} onClick={onCopia}>
          Guardar o recuperar una copia
          <small>También para volver a lo de antes</small>
        </button>
      </section>
    </div>
  </Marco>
);
