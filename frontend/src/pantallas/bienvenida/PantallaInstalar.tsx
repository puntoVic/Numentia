import { type CSSProperties, type ReactNode, useState } from 'react';
import { leerConexion } from '../../cuenta/conexionLocal';
import { nadaGuardado } from '../../progreso/copiaLocal';
import { estaInstalada, esteEquipo, type Guia, instalar, useInstalacion } from '../../pwa/instalacion';
import { Cabecera } from '../comun/Cabecera';
import css from './PantallaInstalar.module.css';

interface Paso {
  que: string;
  detalle: string;
  /** El dibujo del botón que hay que buscar. */
  dibujo: ReactNode;
}

const TOCA_INSTALAR = 'Aparece con tus demás aplicaciones';

/** Con los nombres que ponen los propios menús. Cambian con la versión: si uno cambia, se corrige aquí. */
const GUIAS: Record<Guia, { nombre: string; pasos: Paso[] }> = {
  android: {
    nombre: 'Android',
    pasos: [
      { que: 'Toca los tres puntos', detalle: 'Arriba, a la derecha de la dirección', dibujo: <TresPuntos /> },
      {
        que: 'Elige «Instalar y crear acceso directo»',
        detalle: 'En otras versiones pone «Agregar a la pantalla principal»',
        dibujo: <Descargar />,
      },
      { que: 'Toca «Instalar»', detalle: TOCA_INSTALAR, dibujo: <Hecho /> },
    ],
  },
  samsung: {
    nombre: 'Samsung',
    pasos: [
      {
        que: 'Abre el menú de las tres rayas',
        detalle: 'Si junto a la dirección ves este otro dibujo, basta con tocarlo',
        dibujo: (
          <>
            <TresRayas />
            <Descargar />
          </>
        ),
      },
      { que: 'Toca «Agregar página a»', detalle: 'Y luego «Pantalla de inicio»', dibujo: <Mas /> },
      { que: 'Toca «Instalar» o «Agregar»', detalle: TOCA_INSTALAR, dibujo: <Hecho /> },
    ],
  },
  iphone: {
    nombre: 'iPhone',
    pasos: [
      { que: 'En Safari, toca Compartir', detalle: 'Si no lo ves, está dentro de los tres puntos', dibujo: <Compartir /> },
      { que: 'Baja y toca «Agregar a Inicio»', detalle: 'En algunos iPhone pone «Añadir a pantalla de inicio»', dibujo: <Mas /> },
      { que: 'Toca «Agregar»', detalle: 'Si sale «Abrir como app web», déjalo activado', dibujo: <Interruptor /> },
    ],
  },
  ipad: {
    nombre: 'iPad',
    pasos: [
      { que: 'En Safari, toca Compartir', detalle: 'Arriba, junto a la dirección', dibujo: <Compartir /> },
      { que: 'Toca «Agregar a Inicio»', detalle: 'Si no lo ves, toca antes «Ver más»', dibujo: <Mas /> },
      { que: 'Toca «Agregar»', detalle: 'Si sale «Abrir como app web», déjalo activado', dibujo: <Interruptor /> },
    ],
  },
  computadora: {
    nombre: 'Computadora',
    pasos: [
      { que: 'Ábrela en Chrome o en Edge', detalle: 'También se puede jugar sin instalarla', dibujo: <Navegador /> },
      { que: 'Toca el dibujo de instalar', detalle: 'Al final de la barra de la dirección', dibujo: <Descargar /> },
      { que: 'Toca «Instalar»', detalle: 'Se abre en su propia ventana', dibujo: <Hecho /> },
    ],
  },
};

const SALIR_DE_LA_OTRA_APP: Paso[] = [
  { que: 'Toca los tres puntos', detalle: 'Los de la aplicación en la que abriste el enlace', dibujo: <TresPuntosSeguidos /> },
  { que: 'Elige «Abrir en el navegador»', detalle: 'En iPhone y iPad, que sea Safari', dibujo: <Navegador /> },
  { que: 'Ya en el navegador, instálala', detalle: 'Te diremos cómo', dibujo: <Descargar /> },
];

interface Props {
  onVolver: () => void;
  /** Donde ya se ha jugado: la copia es lo único que pasa de Safari a la app instalada. */
  onCopia?: () => void;
  /** Tras la bienvenida, para jugar sin buscar el icono. */
  onEmpezar?: () => void;
}

/** Los pasos de este dispositivo, y los de cualquier otro para ayudar a otra persona. */
export function PantallaInstalar({ onVolver, onCopia, onEmpezar }: Props) {
  const equipo = esteEquipo();
  const [instalada] = useState(estaInstalada);
  const [otra, setOtra] = useState<Guia | null>(null);
  const instalacion = useInstalacion();

  const aqui = !instalada && (otra === null || (otra === equipo.guia && !equipo.dentroDeOtraApp));
  const salirAntes = aqui && equipo.dentroDeOtraApp;
  const guia = otra ?? equipo.guia;

  if (aqui && instalacion === 'hecha') {
    return (
      <Marco titulo="Ya está" onVolver={onVolver}>
        <p className={css.porque}>Búscala entre tus aplicaciones: puede tardar un momento en aparecer. Se abre a pantalla completa.</p>
        <button className={css.principal} onClick={onEmpezar ?? onVolver}>
          {onEmpezar ? 'Empezar aquí' : 'Volver'}
        </button>
      </Marco>
    );
  }

  return (
    <Marco titulo={salirAntes ? 'Ábrela en el navegador' : aqui ? 'Instalar Numentia' : 'En otro dispositivo'} onVolver={onVolver}>
      {!salirAntes && (
        <p className={css.porque}>
          {aqui ? (
            'Aparece con tus demás aplicaciones y se abre a pantalla completa. Ocupa menos que una foto.'
          ) : (
            <>
              Abre <strong>{location.host}</strong> en ese dispositivo y sigue estos pasos.
            </>
          )}
        </p>
      )}
      {!salirAntes && (guia === 'iphone' || guia === 'ipad') && <AntesDeInstalar onCopia={aqui && !nadaGuardado() ? onCopia : undefined} />}
      {aqui && !salirAntes && instalacion === 'boton' ? (
        <>
          <button className={css.principal} onClick={() => void instalar()}>
            Instalar ahora
          </button>
          <p className={css.porque}>El navegador te preguntará si quieres instalarla.</p>
        </>
      ) : (
        <ol className={css.pasos}>
          {(salirAntes ? SALIR_DE_LA_OTRA_APP : GUIAS[guia].pasos).map(({ que, detalle, dibujo }) => (
            <li key={que}>
              <span>
                {que}
                <small>{detalle}</small>
              </span>
              <span className={css.dibujo} aria-hidden="true">
                {dibujo}
              </span>
            </li>
          ))}
        </ol>
      )}
      <div className={css.otros} role="group" aria-label="Pasos para otro dispositivo">
        <span>¿En otro dispositivo?</span>
        {(Object.keys(GUIAS) as Guia[]).map((id) => (
          <button key={id} aria-pressed={!salirAntes && id === guia} onClick={() => setOtra(id)}>
            {GUIAS[id].nombre}
          </button>
        ))}
      </div>
    </Marco>
  );
}

/** Lo guardado en Safari no pasa a la app instalada, y la sesión tampoco. */
const AntesDeInstalar = ({ onCopia }: { onCopia: (() => void) | undefined }) =>
  leerConexion() ? (
    <p className={css.aviso}>La app instalada empieza de cero. Al abrirla, entra con tu correo en «Padres» y tendrás lo mismo que aquí.</p>
  ) : onCopia ? (
    <div className={css.aviso}>
      <p>Aquí ya hay partidas jugadas, y la app instalada empieza de cero. Antes, guarda una copia; luego recupérala en ella, en «Padres».</p>
      <button onClick={onCopia}>Guardar una copia</button>
    </div>
  ) : (
    <p className={css.aviso}>
      Hazlo antes de la primera partida: la app instalada empieza de cero.
      {__HAY_CUENTAS__ && ' Si ya tienes cuenta, entra en ella desde «Padres».'}
    </p>
  );

const Marco = ({ titulo, onVolver, children }: { titulo: string; onVolver: () => void; children: ReactNode }) => (
  <main className={css.pantalla} style={{ '--color': 'var(--tinta)' } as CSSProperties}>
    <Cabecera onSalir={onVolver} volver="Volver">
      {titulo}
    </Cabecera>
    <section className={css.centro}>{children}</section>
  </main>
);

// ── Los botones que hay que buscar, como se ven en cada sistema. Son funciones para poder usarlos en las guías de arriba ──

function Dibujo({ children, grosor }: { children: ReactNode; grosor?: number }) {
  return (
    <svg viewBox="0 0 24 24" strokeWidth={grosor}>
      {children}
    </svg>
  );
}

function Compartir() {
  return (
    <Dibujo>
      <path d="M12 15V3M8 6.5L12 2.5l4 4M7 10H5v11h14V10h-2" />
    </Dibujo>
  );
}

function Mas() {
  return (
    <Dibujo>
      <rect x="4" y="4" width="16" height="16" rx="4" />
      <path d="M12 8.5v7M8.5 12h7" />
    </Dibujo>
  );
}

function Interruptor() {
  return (
    <svg viewBox="0 0 24 24">
      <rect x="2" y="7" width="20" height="10" rx="5" fill="#138A55" stroke="none" />
      <circle cx="17" cy="12" r="3.6" fill="#fff" stroke="none" />
    </svg>
  );
}

function Hecho() {
  return (
    <svg viewBox="0 0 24 24">
      <path d="M4 12.5l5.5 5.5L20 6.5" stroke="#138A55" strokeWidth="3.2" />
    </svg>
  );
}

function TresPuntos() {
  return (
    <Dibujo grosor={4}>
      <path d="M12 5v.01M12 12v.01M12 19v.01" />
    </Dibujo>
  );
}

function TresPuntosSeguidos() {
  return (
    <Dibujo grosor={4}>
      <path d="M5 12h.01M12 12h.01M19 12h.01" />
    </Dibujo>
  );
}

function TresRayas() {
  return (
    <Dibujo>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </Dibujo>
  );
}

function Descargar() {
  return (
    <Dibujo>
      <path d="M12 3v11M7.5 10L12 14.5 16.5 10M5 20h14" />
    </Dibujo>
  );
}

function Navegador() {
  return (
    <Dibujo>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />
    </Dibujo>
  );
}
