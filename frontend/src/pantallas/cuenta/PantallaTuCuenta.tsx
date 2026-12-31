import { useState } from 'react';
import { cerrarDispositivo, cerrarSesion, type DispositivoDeLaCuenta, verDispositivos } from '../../api/cuenta';
import { leerConexion, ninosConChoque, salir } from '../../cuenta/conexionLocal';
import { cabeOtro, estaAqui, type NinoDeLaLista, traerDeVuelta, verNinosDeLaCuenta } from '../../cuenta/ninosDeLaCuenta';
import { conSesion } from '../../cuenta/sesion';
import { sincronizarDelTodo } from '../../cuenta/sincronizar';
import { recompensasDe } from '../../progreso/copiaLocal';
import { leerNinos, NOMBRES, sacarTodo } from '../../progreso/ninosLocal';
import { dibujoConocido, Marco, Ninos } from '../comun/Tarjetas';
import tarjetas from '../comun/Tarjetas.module.css';
import { Retrato } from '../ninos/Retrato';
import { loConseguido } from '../padres/loConseguido';
import css from './Cuenta.module.css';
import { Aviso, deQuien, LoQueFalta, type Mensaje, TodoGuardado } from './Estado';
import { describir, porQueNo } from './textos';
import { useCarga } from './useCarga';

interface Props {
  /** Lo que ha pasado justo antes de volver aquí. */
  mensaje?: Mensaje | undefined;
  onEntrar: () => void;
  onElegirTodo: () => void;
  onElegirNino: (id: number) => void;
  onBorrarNino: (nino: NinoDeLaLista) => void;
  onBorrarCuenta: () => void;
  onVolver: () => void;
}

/** Quiénes están en la cuenta, si está todo guardado y en qué dispositivos se ha entrado. */
export function PantallaTuCuenta({ mensaje: alLlegar, onEntrar, onElegirTodo, onElegirNino, onBorrarNino, onBorrarCuenta, onVolver }: Props) {
  const conexion = leerConexion();
  const sePuedeVer = conexion !== null && !conexion.fuera && !conexion.porElegir;
  const [carga, otraVez] = useCarga(async () => {
    if (!sePuedeVer) {
      return null;
    }
    await sincronizarDelTodo();
    const [ninos, dispositivos] = await Promise.all([verNinosDeLaCuenta(), conSesion(verDispositivos)]);
    return { ninos, dispositivos };
  });
  const [mensaje, setMensaje] = useState(alLlegar);
  const [ocupado, setOcupado] = useState(false);
  const visto = carga.tipo === 'lista' ? carga.datos : null;

  /** Hace algo en la cuenta, dice cómo ha ido y vuelve a mirarla. */
  const hacer = async (que: () => Promise<Mensaje>) => {
    setOcupado(true);
    setMensaje(await que().catch((error: unknown) => ({ bien: false, texto: porQueNo(error) })));
    setOcupado(false);
    otraVez();
  };

  const traer = ({ cuenta, nino }: NinoDeLaLista) =>
    hacer(async () =>
      (await traerDeVuelta(cuenta))
        ? { bien: true, texto: `${NOMBRES[dibujoConocido(nino)]} vuelve a estar en este dispositivo.` }
        : { bien: false, texto: 'No se ha podido traer. No ha cambiado nada.' },
    );

  const cerrar = ({ id }: DispositivoDeLaCuenta) =>
    hacer(async () => {
      await conSesion((llave) => cerrarDispositivo(llave, id));
      return { bien: true, texto: 'Sesión cerrada en el otro dispositivo. Lo que hay allí se queda, pero ya no se guarda en tu cuenta.' };
    });

  const salirDeAqui = () => {
    const llave = leerConexion()?.llave;
    salir();
    if (llave) {
      void cerrarSesion(llave).catch(() => {}); // Aquí ya no queda la llave: si no llega, caduca sola.
    }
    onVolver();
  };

  return (
    <Marco titulo="Tu cuenta" onVolver={onVolver}>
      <div className={tarjetas.tarjetas}>
        <section className={tarjetas.tarjeta}>
          <h2 className={css.correo}>{conexion?.correo ?? 'Tu cuenta'}</h2>
          {mensaje && <Aviso mensaje={mensaje} />}
          {conexion?.fuera ? (
            <Pendiente texto="La sesión de este dispositivo ya no vale. Lo de aquí sigue aquí, pero no se guarda en tu cuenta." boton="Volver a entrar" onClick={onEntrar} />
          ) : conexion?.porElegir ? (
            <Pendiente texto="Hay partidas aquí y en tu cuenta. Hasta que elijas con cuál te quedas, no se guarda nada." boton="Comparar y elegir" onClick={onElegirTodo} />
          ) : (
            <>
              <LoQueFalta>{ninosConChoque().length === 0 && carga.tipo !== 'fallo' && !mensaje && <TodoGuardado />}</LoQueFalta>
              {ninosConChoque().map((id) => (
                <Pendiente
                  key={id}
                  texto={`Lo${deQuien(leerNinos().filter((n) => n.id === id)) || ' que hay aquí'} no es igual en este dispositivo y en tu cuenta.`}
                  boton="Comparar y elegir"
                  onClick={() => onElegirNino(id)}
                />
              ))}
              {carga.tipo === 'cargando' && (
                <p className={tarjetas.nota} role="status">
                  Mirando tu cuenta…
                </p>
              )}
              {carga.tipo === 'fallo' && (
                <>
                  <Aviso mensaje={{ bien: false, texto: porQueNo(carga.error) }} />
                  <button className={tarjetas.boton} onClick={otraVez}>
                    Volver a probar
                  </button>
                </>
              )}
            </>
          )}
          {visto ? (
            <ListaDeNinos ninos={visto.ninos} ocupado={ocupado} onTraer={(n) => void traer(n)} onBorrar={onBorrarNino} />
          ) : (
            <Ninos ninos={sacarTodo()} />
          )}
          <button className={tarjetas.boton} onClick={salirDeAqui}>
            Cerrar la sesión aquí
            <small>Lo de este dispositivo se queda</small>
          </button>
        </section>
        {visto && (
          <section className={tarjetas.tarjeta}>
            <h2>Dónde has entrado</h2>
            <ul className={css.filas}>
              {visto.dispositivos.map((uno) => {
                const { nombre, detalle } = describir(uno);
                return (
                  <li key={uno.id}>
                    <span className={css.quien}>
                      <strong>{nombre}</strong>
                      <small>{detalle}</small>
                    </span>
                    {!uno.esEste && (
                      <button className={css.accion} disabled={ocupado} onClick={() => void cerrar(uno)} aria-label={`Cerrar sesión en ${nombre}, ${detalle}`}>
                        Cerrar sesión
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
            <button className={css.enlace} onClick={onBorrarCuenta}>
              Borrar la cuenta
            </button>
          </section>
        )}
      </div>
    </Marco>
  );
}

const Pendiente = ({ texto, boton, onClick }: { texto: string; boton: string; onClick: () => void }) => (
  <>
    <p className={css.pendiente}>{texto}</p>
    <button className={`${tarjetas.boton} ${tarjetas.principal}`} onClick={onClick}>
      {boton}
    </button>
  </>
);

interface PropsLista {
  ninos: readonly NinoDeLaLista[];
  ocupado: boolean;
  onTraer: (nino: NinoDeLaLista) => void;
  onBorrar: (nino: NinoDeLaLista) => void;
}

function ListaDeNinos({ ninos, ocupado, onTraer, onBorrar }: PropsLista) {
  if (ninos.length === 0) {
    return <p className={tarjetas.nota}>Todavía no hay nadie en tu cuenta. Se guardará solo al acabar la primera partida.</p>;
  }
  const faltaAlguien = !ninos.every(estaAqui);
  return (
    <>
      <ul className={css.filas}>
        {ninos.map((uno) => {
          const dibujo = dibujoConocido(uno.nino);
          return (
            <li key={uno.cuenta}>
              <Retrato dibujo={dibujo} />
              <span className={css.quien}>
                <strong>{NOMBRES[dibujo]}</strong>
                <small>{loConseguido(recompensasDe(uno.nino))}</small>
                {!estaAqui(uno) && <small>No está en este dispositivo</small>}
                <span className={css.acciones}>
                  {!estaAqui(uno) && cabeOtro() && (
                    <button className={css.accion} disabled={ocupado} onClick={() => onTraer(uno)} aria-label={`Traer aquí a ${NOMBRES[dibujo]}`}>
                      Traer aquí
                    </button>
                  )}
                  <button
                    className={`${css.accion} ${css.borrar}`}
                    disabled={ocupado}
                    onClick={() => onBorrar(uno)}
                    aria-label={`Borrar de la cuenta a ${NOMBRES[dibujo]}`}
                  >
                    Borrar de la cuenta
                  </button>
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      {faltaAlguien && !cabeOtro() && (
        <p className={tarjetas.nota}>En este dispositivo ya no cabe nadie más. Para traer a alguien, antes quita a otro en «Cambiar o añadir».</p>
      )}
    </>
  );
}
