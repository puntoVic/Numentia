import { type ComponentType, lazy } from 'react';
import { Marco } from '../comun/Tarjetas';
import css from '../comun/Tarjetas.module.css';
import type { PropsAvisos } from '../cuenta/AvisosDeLaCuenta';
import type { PropsBorrarloTodo } from '../cuenta/BorrarloTodoConCuenta';
import type { PropsQuitar } from '../cuenta/QuitarConCuenta';
import type { PropsZonaCuenta } from '../cuenta/ZonaCuenta';

// Las pantallas de la cuenta se cargan aparte, al abrirlas. La condición va escrita en cada una: si no, el compilador las incluye
// igual en la app publicada.

const Nada = () => null;

/** Sin internet, y sin que el navegador las tuviera guardadas. */
const NoSeAbre = ({ onVolver }: { onVolver: () => void }) => (
  <Marco titulo="Tu cuenta" onVolver={onVolver}>
    <div className={`${css.tarjetas} ${css.una}`}>
      <section className={css.tarjeta}>
        <p className={css.problema}>No se ha podido abrir. Conéctate a internet, cierra la app y ábrela otra vez.</p>
      </section>
    </div>
  </Marco>
);

export const ZonaCuenta: ComponentType<PropsZonaCuenta> = __HAY_CUENTAS__
  ? lazy(() => import('../cuenta').then((m) => ({ default: m.ZonaCuenta }), () => ({ default: NoSeAbre })))
  : Nada;

export const AvisosDeLaCuenta: ComponentType<PropsAvisos> = __HAY_CUENTAS__
  ? lazy(() => import('../cuenta').then((m) => ({ default: m.AvisosDeLaCuenta }), () => ({ default: Nada })))
  : Nada;

export const QuitarConCuenta: ComponentType<PropsQuitar> = __HAY_CUENTAS__
  ? lazy(() => import('../cuenta').then((m) => ({ default: m.QuitarConCuenta }), () => ({ default: NoSeAbre })))
  : Nada;

export const BorrarloTodoConCuenta: ComponentType<PropsBorrarloTodo> = __HAY_CUENTAS__
  ? lazy(() => import('../cuenta').then((m) => ({ default: m.BorrarloTodoConCuenta }), () => ({ default: NoSeAbre })))
  : Nada;
