import { type ReactNode, useState } from 'react';
import { type Eleccion, elegirTodo, type EnLaCuenta, resolverChoque, verChoque, verLoDeLaCuenta } from '../../cuenta/elegir';
import { conSesion } from '../../cuenta/sesion';
import { sincronizarDelTodo } from '../../cuenta/sincronizar';
import { DIAS_PARA_VOLVER, loDeAntes, nadaGuardado, recuperar } from '../../progreso/copiaLocal';
import { type Apartado, leerNinos, NOMBRES, sacarTodo } from '../../progreso/ninosLocal';
import { Marco, Ninos } from '../comun/Tarjetas';
import css from '../comun/Tarjetas.module.css';
import propio from './Cuenta.module.css';
import { Aviso, Esperando, LoQueFalta, Una } from './Estado';
import { cuando, porQueNo } from './textos';
import { useCarga } from './useCarga';

const NO_CABE = 'No queda sitio en este dispositivo. No ha cambiado nada: borra algo y vuelve a probar.';

/** Al acabar de entrar, si no hay nada que elegir. */
export function PantallaYaSeGuarda({ onSeguir }: { onSeguir: () => void }) {
  const [carga] = useCarga(sincronizarDelTodo);
  if (carga.tipo === 'cargando') {
    return <Esperando titulo="Un momento" texto="Guardando lo de quienes juegan aquí…" />;
  }
  return (
    <Una titulo={carga.tipo === 'lista' ? 'Ya se guarda solo' : 'Ya has entrado'}>
      <LoQueFalta>
        <p className={css.bien}>
          {nadaGuardado()
            ? 'Todavía no hay nada que guardar. Se guardará solo al acabar cada partida.'
            : 'El progreso está en tu cuenta. Para seguir en otro dispositivo, entra allí con el mismo correo.'}
        </p>
      </LoQueFalta>
      {!nadaGuardado() && <Ninos ninos={sacarTodo()} />}
      <button className={`${css.boton} ${css.principal}`} onClick={onSeguir}>
        Seguir
      </button>
    </Una>
  );
}

/** En un dispositivo donde todavía no ha jugado nadie. */
export function PantallaTraer({ onTraido, onSeguir }: { onTraido: () => void; onSeguir: () => void }) {
  const [carga, otraVez] = useCarga(() => conSesion(verLoDeLaCuenta));
  const [trayendo, setTrayendo] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);

  if (carga.tipo === 'cargando') {
    return <Esperando titulo="Un momento" texto="Mirando qué hay en tu cuenta…" />;
  }
  if (carga.tipo === 'fallo') {
    return <NoSeVe error={carga.error} onOtraVez={otraVez} onVolver={onSeguir} />;
  }
  if (carga.datos.length === 0) {
    return <PantallaYaSeGuarda onSeguir={onSeguir} />;
  }

  const traer = async () => {
    setFallo(null);
    setTrayendo(true);
    try {
      await sincronizarDelTodo();
      onTraido();
    } catch (error) {
      setFallo(porQueNo(error));
      setTrayendo(false);
    }
  };

  return (
    <Una titulo="Esto hay en tu cuenta">
      <p className={css.nota}>Se guardó {cuando(loUltimo(carga.datos))}</p>
      <Ninos ninos={losNinos(carga.datos)} />
      {fallo && <Aviso mensaje={{ bien: false, texto: fallo }} />}
      <button className={`${css.boton} ${css.principal}`} disabled={trayendo} onClick={() => void traer()}>
        {trayendo ? 'Un momento…' : 'Traerlo a este dispositivo'}
      </button>
      <p className={css.nota}>Aquí todavía no ha jugado nadie, así que no se pierde nada.</p>
    </Una>
  );
}

const losNinos = (enLaCuenta: readonly EnLaCuenta[]): Apartado[] => enLaCuenta.flatMap(({ nino }) => nino ?? []);

const loUltimo = (enLaCuenta: readonly EnLaCuenta[]): string => enLaCuenta.map((n) => n.guardadoEn).sort().at(-1)!;

interface PropsElegir {
  onElegido: () => void;
  onVolver: () => void;
}

/** Al entrar en un dispositivo donde ya se jugaba, y la cuenta también tiene partidas. */
export function PantallaElegirTodo({ onElegido, onVolver }: PropsElegir) {
  const [carga, otraVez] = useCarga(() =>
    conSesion(async () => {
      const hay = await verLoDeLaCuenta();
      if (hay.length === 0) {
        await elegirTodo('aqui', hay); // Lo han borrado mientras tanto: ya no hay dos sitios.
      }
      return hay;
    }),
  );

  if (carga.tipo === 'cargando') {
    return <Esperando titulo="Un momento" texto="Mirando qué hay en tu cuenta…" />;
  }
  if (carga.tipo === 'fallo') {
    return <NoSeVe error={carga.error} onOtraVez={otraVez} onVolver={onVolver} />;
  }
  if (carga.datos.length === 0) {
    return <PantallaYaSeGuarda onSeguir={onElegido} />;
  }

  return (
    <Comparar
      titulo="¿Con cuál te quedas?"
      enLaCuenta={<LoGuardado guardadoEn={loUltimo(carga.datos)} ninos={losNinos(carga.datos)} />}
      aqui={sacarTodo()}
      quedarse={{ cuenta: 'Quedarme con lo de la cuenta', aqui: 'Quedarme con lo de aquí' }}
      onElegir={(eleccion) => conSesion(() => elegirTodo(eleccion, carga.datos))}
      onElegido={onElegido}
      onVolver={onVolver}
    />
  );
}

/** Un niño que ha jugado en dos dispositivos sin internet, o que alguien borró de la cuenta y aquí ha seguido jugando. */
export function PantallaElegirNino({ id, onElegido, onVolver }: PropsElegir & { id: number }) {
  const [carga, otraVez] = useCarga(() =>
    conSesion(async () => {
      const hay = await verChoque(id);
      if (hay?.version === 0) {
        resolverChoque(id, 'aqui', hay);
        return null;
      }
      return hay;
    }),
  );
  const aqui = sacarTodo().filter((n) => n.id === id);

  if (carga.tipo === 'cargando') {
    return <Esperando titulo="Un momento" texto="Mirando qué hay en tu cuenta…" onVolver={onVolver} />;
  }
  if (carga.tipo === 'fallo') {
    return <NoSeVe error={carga.error} onOtraVez={otraVez} onVolver={onVolver} />;
  }
  if (carga.datos === null || aqui.length === 0) {
    return (
      <Una titulo="Ya está">
        <p className={css.bien}>Ya no hay nada que elegir.</p>
        <button className={`${css.boton} ${css.principal}`} onClick={onVolver}>
          Seguir
        </button>
      </Una>
    );
  }

  const enLaCuenta = carga.datos;
  const nombre = leerNinos().length > 1 ? NOMBRES[aqui[0]!.dibujo] : null;
  const comun = {
    aqui,
    onElegir: async (eleccion: Eleccion) => resolverChoque(id, eleccion, enLaCuenta),
    onElegido,
    onVolver,
  };
  return enLaCuenta.nino ? (
    <Comparar
      titulo={nombre ? `¿Con cuál se queda ${nombre}?` : '¿Con cuál se queda?'}
      enLaCuenta={<LoGuardado guardadoEn={enLaCuenta.guardadoEn} ninos={[enLaCuenta.nino]} />}
      quedarse={{ cuenta: 'Quedarse con lo de la cuenta', aqui: 'Quedarse con lo de aquí' }}
      {...comun}
    />
  ) : (
    <Comparar
      titulo={nombre ? `¿Borrar también aquí a ${nombre}?` : '¿Borrar también lo de aquí?'}
      enLaCuenta={<p>Lo suyo se borró {cuando(enLaCuenta.guardadoEn)}. Aquí había algo sin guardar, y por eso no se ha quitado.</p>}
      quedarse={{ cuenta: 'Borrarlo también aquí', aqui: 'Devolverlo a la cuenta' }}
      seBorro
      {...comun}
    />
  );
}

const LoGuardado = ({ guardadoEn, ninos }: { guardadoEn: string; ninos: readonly Apartado[] }) => (
  <>
    <p className={css.nota}>Se guardó {cuando(guardadoEn)}</p>
    <Ninos ninos={ninos} />
  </>
);

interface PropsComparar extends PropsElegir {
  titulo: string;
  enLaCuenta: ReactNode;
  aqui: readonly Apartado[];
  quedarse: Record<Eleccion, string>;
  /** En la cuenta ya no está: no hay dos cosas que comparar. */
  seBorro?: boolean;
  /** Da `false` si no cabe. */
  onElegir: (eleccion: Eleccion) => Promise<boolean>;
}

function Comparar({ titulo, enLaCuenta, aqui, quedarse, seBorro = false, onElegir, onElegido, onVolver }: PropsComparar) {
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);

  const elegir = async (eleccion: Eleccion) => {
    setFallo(null);
    setOcupado(true);
    try {
      if (await onElegir(eleccion)) {
        await sincronizarDelTodo().catch(() => {}); // Ya está elegido: si ahora no se puede guardar, se guardará solo.
        return onElegido();
      }
      setFallo(NO_CABE);
    } catch (error) {
      setFallo(porQueNo(error));
    }
    setOcupado(false);
  };

  return (
    <Marco titulo={titulo} onVolver={onVolver}>
      <div className={css.tarjetas}>
        <section className={css.tarjeta}>
          <h2>En tu cuenta</h2>
          {enLaCuenta}
          <button className={css.boton} disabled={ocupado} onClick={() => void elegir('cuenta')}>
            {quedarse.cuenta}
            <small>Cambia lo de este dispositivo</small>
          </button>
        </section>
        <section className={css.tarjeta}>
          <h2>En este dispositivo</h2>
          <p className={css.nota}>Lo que hay ahora</p>
          <Ninos ninos={aqui} />
          <button className={css.boton} disabled={ocupado} onClick={() => void elegir('aqui')}>
            {quedarse.aqui}
            <small>Cambia tu cuenta y los demás dispositivos</small>
          </button>
        </section>
        <div className={propio.alPie}>
          {fallo && <Aviso mensaje={{ bien: false, texto: fallo }} />}
          <p className={css.nota}>
            {!seBorro && 'Las dos cosas no se suman. '}Si te equivocas, podrás volver atrás durante {DIAS_PARA_VOLVER} días.
          </p>
        </div>
      </div>
    </Marco>
  );
}

/** Después de traer o de elegir. */
export function PantallaHecho({ onSeguir }: { onSeguir: () => void }) {
  const [vuelta, setVuelta] = useState<'no' | 'volviendo' | 'noCabe'>('no');
  const antes = loDeAntes();

  const volver = async () => {
    if (!antes || !recuperar(antes)) {
      return setVuelta('noCabe');
    }
    setVuelta('volviendo');
    await sincronizarDelTodo().catch(() => {});
    setVuelta('no');
  };

  if (vuelta === 'volviendo') {
    return <Esperando titulo="Un momento" texto="Volviendo a lo de antes…" />;
  }
  return (
    <Una titulo="Ya está">
      <LoQueFalta>
        <p className={css.bien}>A partir de ahora se guarda solo, aquí y en tu cuenta.</p>
      </LoQueFalta>
      <Ninos ninos={sacarTodo()} />
      {vuelta === 'noCabe' && <Aviso mensaje={{ bien: false, texto: NO_CABE }} />}
      <button className={`${css.boton} ${css.principal}`} onClick={onSeguir}>
        Seguir
      </button>
      {antes && (
        <button className={css.boton} onClick={() => void volver()}>
          Volver a lo de antes
          <small>Puedes hacerlo durante {DIAS_PARA_VOLVER} días, desde «Copia de seguridad»</small>
        </button>
      )}
    </Una>
  );
}

/** Lo de la cuenta no se ha podido leer. */
const NoSeVe = ({ error, onOtraVez, onVolver }: { error: unknown; onOtraVez: () => void; onVolver: () => void }) => (
  <Una titulo="Tu cuenta" onVolver={onVolver}>
    <Aviso mensaje={{ bien: false, texto: porQueNo(error) }} />
    <button className={`${css.boton} ${css.principal}`} onClick={onOtraVez}>
      Volver a probar
    </button>
  </Una>
);
