import { type ChangeEvent, type CSSProperties, type ReactNode, useRef, useState } from 'react';
import {
  type Antes,
  apuntarCopia,
  type Copia,
  DIAS_PARA_VOLVER,
  entenderCopia,
  escribirCopia,
  hayPartidasDespues,
  type Lectura,
  loDeAntes,
  nadaGuardado,
  nombreDelArchivo,
  recompensasDe,
  recuperar,
  ultimaCopia,
} from '../../progreso/copiaLocal';
import { type Apartado, DIBUJOS, NOMBRES, sacarTodo } from '../../progreso/ninosLocal';
import { Cabecera } from '../comun/Cabecera';
import { Retrato } from '../ninos/Retrato';
import { compartir, descargar, sePuedeCompartir } from './archivos';
import { loConseguido } from './loConseguido';
import css from './PantallaCopia.module.css';

type Vista = { tipo: 'inicio' } | { tipo: 'revisar'; copia: Copia } | { tipo: 'volver'; copia: Antes } | { tipo: 'hecho' };

interface Mensaje {
  bien: boolean;
  texto: string;
}

const NO_CABE = 'No queda sitio en este dispositivo para recuperarla. No ha cambiado nada: borra algo y vuelve a probar.';

const PROBLEMAS: Record<Exclude<Lectura['tipo'], 'copia'>, string> = {
  noEs: 'Ese archivo no es una copia de Numentia, o está incompleto. Busca uno que empiece por «numentia-» y lleve una fecha.',
  masNueva: 'Esa copia es de una versión más nueva de Numentia. Con internet, cierra la app, ábrela otra vez y vuelve a probar.',
};

/** Mucho más de lo que ocupa una copia con seis niños: no hace falta leer un vídeo entero para saber que no lo es. */
const TAMANO_MAXIMO = 10_000_000;

interface Props {
  onVolver: () => void;
  /** Con lo que hay ahora, que puede ser de otros niños. */
  onRecuperada: () => void;
}

/** Guardar en un archivo lo que han conseguido, y recuperarlo en este dispositivo o en otro. */
export function PantallaCopia({ onVolver, onRecuperada }: Props) {
  const [vista, setVista] = useState<Vista>({ tipo: 'inicio' });
  const [alGuardar, setAlGuardar] = useState<Mensaje | null>(null);
  const [alRecuperar, setAlRecuperar] = useState<string | null>(null);

  const cambiarPor = (copia: Copia | Antes) => {
    const cabe = recuperar(copia);
    setAlRecuperar(cabe ? null : NO_CABE);
    setVista({ tipo: cabe ? 'hecho' : 'inicio' });
  };

  switch (vista.tipo) {
    case 'revisar':
    case 'volver':
      return (
        <Revisar
          copia={vista.copia}
          esDeAntes={vista.tipo === 'volver'}
          onRecuperar={() => cambiarPor(vista.copia)}
          onVolver={() => setVista({ tipo: 'inicio' })}
        />
      );

    case 'hecho':
      return <Hecho onDeshacer={cambiarPor} onSeguir={onRecuperada} />;

    case 'inicio':
      return (
        <Marco titulo="Copia de seguridad" onVolver={onVolver}>
          <div className={css.tarjetas}>
            <Guardar mensaje={alGuardar} onMensaje={setAlGuardar} />
            <Recuperar
              problema={alRecuperar}
              onProblema={setAlRecuperar}
              onCopia={(copia) => {
                setAlRecuperar(null);
                setVista({ tipo: 'revisar', copia });
              }}
              onVolverALoDeAntes={(copia) => setVista({ tipo: 'volver', copia })}
            />
          </div>
        </Marco>
      );
  }
}

function Guardar({ mensaje, onMensaje }: { mensaje: Mensaje | null; onMensaje: (m: Mensaje) => void }) {
  const ultima = ultimaCopia();

  const enviar = async () => {
    const resultado = await compartir(nombreDelArchivo(), escribirCopia());
    if (resultado === 'enviado') {
      apuntarCopia();
      onMensaje({ bien: true, texto: 'Copia enviada. Comprueba que ha llegado antes de darla por buena.' });
    } else if (resultado === 'imposible') {
      onMensaje({ bien: false, texto: 'Este navegador no ha podido enviarla. Guárdala en este dispositivo y envía tú el archivo.' });
    }
  };

  const guardar = () => {
    descargar(nombreDelArchivo(), escribirCopia());
    apuntarCopia();
    onMensaje({
      bien: true,
      texto: `Guardada como ${nombreDelArchivo()}. Si este dispositivo se rompe, esa copia se pierde con él: envíala también a otro sitio.`,
    });
  };

  return (
    <section className={css.tarjeta}>
      <h2>Guardar una copia</h2>
      <p>Un archivo con los niveles, las pegatinas y el diario de quienes juegan aquí. No lleva nombres ni datos personales.</p>
      {nadaGuardado() ? (
        <p className={css.nota}>Todavía no hay nada que guardar.</p>
      ) : (
        <>
          {sePuedeCompartir() && (
            <button className={`${css.boton} ${css.principal}`} onClick={() => void enviar()}>
              Enviar a otro sitio
              <small>Tu correo, Drive o un mensaje para ti</small>
            </button>
          )}
          <button className={css.boton} onClick={guardar}>
            Guardar en este dispositivo
            <small>Suele quedar en Descargas</small>
          </button>
          <p className={mensaje ? (mensaje.bien ? css.bien : css.problema) : css.nota} role="status">
            {mensaje?.texto ?? (ultima ? `Última copia: ${momento(ultima.hecha)}.` : 'Todavía no has hecho ninguna.')}
          </p>
        </>
      )}
    </section>
  );
}

interface PropsRecuperar {
  problema: string | null;
  onProblema: (texto: string) => void;
  onCopia: (copia: Copia) => void;
  onVolverALoDeAntes: (antes: Antes) => void;
}

function Recuperar({ problema, onProblema, onCopia, onVolverALoDeAntes }: PropsRecuperar) {
  const entrada = useRef<HTMLInputElement>(null);
  const antes = loDeAntes();

  const alElegir = async ({ target }: ChangeEvent<HTMLInputElement>) => {
    const archivo = target.files?.[0];
    if (!archivo) {
      return;
    }
    // Un archivo que ya no está, o que sigue en la nube, también puede fallar al leerlo.
    const texto = archivo.size > TAMANO_MAXIMO ? '' : await archivo.text().catch(() => '');
    target.value = ''; // Para poder elegir otra vez el mismo.
    const lectura = entenderCopia(texto);
    if (lectura.tipo === 'copia') {
      onCopia(lectura.copia);
    } else {
      onProblema(PROBLEMAS[lectura.tipo]);
    }
  };

  return (
    <section className={css.tarjeta}>
      <h2>Recuperar una copia</h2>
      <p>Para seguir en otro dispositivo, o si se ha borrado lo que había. Primero verás qué trae: al elegir el archivo no cambia nada.</p>
      <input ref={entrada} type="file" accept=".txt,text/plain" hidden onChange={(e) => void alElegir(e)} />
      <button className={`${css.boton} ${nadaGuardado() ? css.principal : ''}`} onClick={() => entrada.current!.click()}>
        Elegir el archivo
        <small>Se llama numentia- y una fecha</small>
      </button>
      {problema && (
        <p className={css.problema} role="alert">
          {problema}
        </p>
      )}
      {antes && (
        <div className={css.antes}>
          <p>El {dia(antes.hecha)} cambiaste lo que había aquí. Todavía puedes volver a como estaba:</p>
          <Ninos ninos={antes.ninos} />
          <button className={css.boton} onClick={() => onVolverALoDeAntes(antes)}>
            Volver a lo de antes
          </button>
        </div>
      )}
    </section>
  );
}

/** Lo que trae y lo que hay, uno al lado del otro, antes de cambiar nada. */
function Revisar({ copia, esDeAntes, onRecuperar, onVolver }: { copia: Copia; esDeAntes: boolean; onRecuperar: () => void; onVolver: () => void }) {
  const [ahora] = useState(() => (nadaGuardado() ? null : sacarTodo()));
  const sePierdenPartidas = ahora !== null && hayPartidasDespues(copia, ahora);
  const laCopia = esDeAntes ? 'lo de antes' : 'la copia';
  return (
    <Marco titulo={esDeAntes ? '¿Volver a lo de antes?' : '¿Es esta la copia?'} onVolver={onVolver}>
      <div className={`${css.tarjetas} ${ahora ? '' : css.una}`}>
        <section className={css.tarjeta}>
          <h2>{esDeAntes ? 'Antes' : 'En la copia'}</h2>
          <p className={css.nota}>{momento(copia.hecha)}</p>
          <Ninos ninos={copia.ninos} />
        </section>
        {ahora && (
          <section className={css.tarjeta}>
            <h2>Ahora en este dispositivo</h2>
            <p className={css.nota}>Se cambia por {laCopia}</p>
            <Ninos ninos={ahora} />
          </section>
        )}
        <section className={`${css.tarjeta} ${css.decidir}`}>
          {ahora && (
            <p className={sePierdenPartidas ? css.problema : css.nota}>
              {sePierdenPartidas && <strong>Aquí hay partidas que no están en {laCopia}. </strong>}
              Las dos cosas no se suman. Si te equivocas, podrás volver a lo de ahora durante {DIAS_PARA_VOLVER} días.
            </p>
          )}
          <button className={`${css.boton} ${css.principal}`} onClick={onRecuperar}>
            {esDeAntes ? 'Volver a lo de antes' : 'Recuperar esta copia'}
          </button>
          <button className={css.boton} onClick={onVolver}>
            No, dejarlo como está
          </button>
        </section>
      </div>
    </Marco>
  );
}

function Hecho({ onDeshacer, onSeguir }: { onDeshacer: (antes: Antes) => void; onSeguir: () => void }) {
  const antes = loDeAntes();
  return (
    <Marco titulo="Ya está">
      <div className={`${css.tarjetas} ${css.una}`}>
        <section className={css.tarjeta}>
          <h2>Ahora en este dispositivo</h2>
          <Ninos ninos={sacarTodo()} />
          <button className={`${css.boton} ${css.principal}`} onClick={onSeguir}>
            Seguir
          </button>
          {antes && (
            <button className={css.boton} onClick={() => onDeshacer(antes)}>
              Volver a lo de antes
              <small>Puedes hacerlo durante {DIAS_PARA_VOLVER} días, desde «Copia de seguridad»</small>
            </button>
          )}
        </section>
      </div>
    </Marco>
  );
}

const Marco = ({ titulo, onVolver, children }: { titulo: string; onVolver?: () => void; children: ReactNode }) => (
  <main className={css.pantalla} style={{ '--color': 'var(--tinta)' } as CSSProperties}>
    {onVolver ? (
      <Cabecera onSalir={onVolver} volver="Volver">
        {titulo}
      </Cabecera>
    ) : (
      <h1 className={css.titulo}>{titulo}</h1>
    )}
    {children}
  </main>
);

/** Con uno solo no se pone dibujo: hasta que hay dos, nadie lo ha elegido. */
const Ninos = ({ ninos }: { ninos: readonly Apartado[] }) => (
  <ul className={css.ninos}>
    {ninos.map((nino) => {
      const dibujo = DIBUJOS.includes(nino.dibujo) ? nino.dibujo : DIBUJOS[0]!; // Una copia puede traer uno que esta versión no tiene.
      return (
        <li key={nino.id}>
          {ninos.length > 1 && <Retrato dibujo={dibujo} />}
          <span>
            {ninos.length > 1 && <strong>{NOMBRES[dibujo]}</strong>}
            {loConseguido(recompensasDe(nino))}
          </span>
        </li>
      );
    })}
  </ul>
);

/** «28 de diciembre de 2026». */
const dia = (fecha: string): string => new Date(fecha).toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' });

/** «28 de diciembre de 2026, 17:05». */
const momento = (fecha: string): string => `${dia(fecha)}, ${new Date(fecha).toLocaleTimeString('es', { hour: 'numeric', minute: '2-digit' })}`;
