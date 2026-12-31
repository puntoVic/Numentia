import { cerrarSesion } from '../../api/cuenta';
import { leerConexion, ninosConChoque } from '../../cuenta/conexionLocal';
import { loPendiente } from '../../cuenta/ninosDeLaCuenta';
import { sincronizarDelTodo } from '../../cuenta/sincronizar';
import { nadaGuardado } from '../../progreso/copiaLocal';
import { borrarTodo } from '../../progreso/ninosLocal';
import { PuertaPadres } from '../padres/PuertaPadres';
import { Esperando } from './Estado';
import { useCarga } from './useCarga';

export interface PropsBorrarloTodo {
  onCopia: () => void;
  onBorrado: () => void;
  onVolver: () => void;
}

const TITULO = 'Borrarlo todo';

/** Hay algo aquí que no está en la cuenta. */
const faltaAlgo = (): boolean => {
  const { porGuardar, rechazados } = loPendiente();
  const conexion = leerConexion();
  return porGuardar.length + rechazados.length + ninosConChoque().length > 0 || (conexion?.porElegir === true && !nadaGuardado());
};

/** Solo lo de este dispositivo: la cuenta se borra desde «Tu cuenta». */
export function BorrarloTodoConCuenta({ onCopia, onBorrado, onVolver }: PropsBorrarloTodo) {
  const [carga] = useCarga(async () => {
    if (faltaAlgo()) {
      await sincronizarDelTodo();
    }
  });
  if (carga.tipo === 'cargando') {
    return <Esperando titulo={TITULO} texto="Un momento: guardando antes lo último que han jugado…" onVolver={onVolver} />;
  }

  const borrar = () => {
    const llave = leerConexion()?.llave;
    borrarTodo();
    if (llave) {
      void cerrarSesion(llave).catch(() => {}); // Aquí ya no queda la llave: si no llega, caduca sola.
    }
    onBorrado();
  };

  return (
    <PuertaPadres
      titulo={TITULO}
      orden={
        faltaAlgo()
          ? 'Se borra lo de este dispositivo y se cierra la sesión. Hay partidas de aquí que no están en tu cuenta, y se perderían. Si aun así quieres, escribe:'
          : 'Se borra lo de este dispositivo y se cierra la sesión. Tu cuenta y lo que guarda se quedan como están. Si es lo que quieres, escribe:'
      }
      volver="Volver sin borrar nada"
      pie={nadaGuardado() ? undefined : { texto: 'Guardar antes una copia', onClick: onCopia }}
      onEntrar={borrar}
      onSalir={onVolver}
    />
  );
}
