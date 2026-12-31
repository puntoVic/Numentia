import type { ReactNode } from 'react';
import { estaInstalada, esteEquipo } from '../../pwa/instalacion';
import css from './PantallaBienvenida.module.css';

type Props =
  | { onEmpezar: () => void; onInstalar: () => void; onEntrar: () => void }
  /** Para verla otra vez desde la zona de padres. */
  | { onVolver: () => void };

/** Para el adulto que abre la app por primera vez: qué es, para quién y qué pasa con lo que consiga el niño. */
export function PantallaBienvenida(props: Props) {
  const { esto, dentroDeOtraApp, guia } = esteEquipo();
  // En iPhone y iPad lo guardado en el navegador se puede borrar, y no pasa a la app instalada: mejor instalarla antes.
  const antesInstalar = !dentroDeOtraApp && (guia === 'iphone' || guia === 'ipad');
  const aviso = antesInstalar
    ? 'Instálala antes de jugar: si no, Safari puede borrar lo que consiga.'
    : dentroDeOtraApp && 'Se abrió dentro de otra aplicación, y ahí se puede perder lo que consiga.';

  return (
    <main className={css.pantalla}>
      <div className={css.presenta}>
        <div className={css.arriba}>
          <Logo />
          <h1>Esto es Numentia</h1>
          <p className={css.que}>Cálculo mental en juegos cortos, para niñas y niños de 6 a 8 años.</p>
          {aviso && !estaInstalada() && <p className={css.aviso}>{aviso}</p>}
        </div>
        <div className={css.botones}>
          {'onVolver' in props ? (
            <button className={css.principal} onClick={props.onVolver}>
              Volver
            </button>
          ) : antesInstalar || dentroDeOtraApp ? (
            <>
              <button className={css.principal} onClick={props.onInstalar}>
                {dentroDeOtraApp ? 'Abrirla en el navegador' : `Instalarla en ${esto}`}
              </button>
              <button className={css.segundo} onClick={props.onEmpezar}>
                {dentroDeOtraApp ? 'Empezar aquí' : 'Empezar sin instalar'}
              </button>
            </>
          ) : (
            <>
              <button className={css.principal} onClick={props.onEmpezar}>
                Empezar
              </button>
              <button className={css.segundo} onClick={props.onInstalar}>
                Instalarla en {esto}
              </button>
            </>
          )}
          {__HAY_CUENTAS__ && 'onEntrar' in props && (
            <button className={css.enlace} onClick={props.onEntrar}>
              Ya tengo cuenta
            </button>
          )}
        </div>
      </div>

      <ul className={css.puntos}>
        <Punto dibujo={<Escalera />} titulo="Que elija el juego que quiera">
          Empieza fácil y sube solo. No hay que elegir nivel.
        </Punto>
        <Punto dibujo={<Escudo />} titulo={import.meta.env.GRATIS}>
          {!__HAY_CUENTAS__ && 'No pedimos su nombre. '}Lo que consigue se guarda en {esto}.
          {__HAY_CUENTAS__ && ' Con una cuenta, también en otros dispositivos.'}
        </Punto>
        <Punto dibujo={<DosPersonas />} titulo="Tú ves cómo va">
          En «Padres»: qué le sale, qué le cuesta y cómo ayudarle.
        </Punto>
      </ul>
    </main>
  );
}

const Punto = ({ dibujo, titulo, children }: { dibujo: ReactNode; titulo: string; children: ReactNode }) => (
  <li>
    {dibujo}
    <strong>{titulo}</strong>
    <span>{children}</span>
  </li>
);

/** El de `public/logo.svg`: aquí dentro no espera a la red. */
const Logo = () => (
  <svg className={css.logo} viewBox="0 0 512 512" aria-hidden="true">
    <rect width="512" height="512" rx="112" fill="#E0601B" />
    <rect x="84" y="231" width="180" height="50" rx="25" fill="#FFFFFF" />
    <rect x="149" y="166" width="50" height="180" rx="25" fill="#FFFFFF" />
    <rect x="300" y="196" width="128" height="46" rx="23" fill="#FFD23F" />
    <rect x="300" y="270" width="128" height="46" rx="23" fill="#FFD23F" />
  </svg>
);

const Escalera = () => (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    <rect x="4" y="32" width="11" height="12" rx="3" fill="#8FD3B2" />
    <rect x="18.5" y="22" width="11" height="22" rx="3" fill="#2DBE78" />
    <rect x="33" y="10" width="11" height="34" rx="3" fill="#138A55" />
  </svg>
);

const Escudo = () => (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    <path d="M24 4l17 6v13c0 11-7 18-17 21C14 41 7 34 7 23V10z" fill="#1273D4" />
    <path d="M16 24l6 6 11-12" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const DosPersonas = () => (
  <svg viewBox="0 0 48 40" fill="none" stroke="#A32FA8" strokeWidth="4" strokeLinecap="round" aria-hidden="true">
    <circle cx="17" cy="11" r="7" />
    <path d="M4 35c0-8 6-13 13-13 3.5 0 6.5 1 9 3" />
    <circle cx="35" cy="21" r="5" />
    <path d="M26 36c0-5 4-8 9-8s9 3 9 8" />
  </svg>
);
