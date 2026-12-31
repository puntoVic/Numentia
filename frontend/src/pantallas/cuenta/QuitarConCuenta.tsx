import { type AlQuitar, siSeQuita } from '../../cuenta/ninosDeLaCuenta';
import { sincronizarDelTodo } from '../../cuenta/sincronizar';
import { type Nino, NOMBRES, quitarNino } from '../../progreso/ninosLocal';
import { PuertaPadres } from '../padres/PuertaPadres';
import { Esperando } from './Estado';
import { useCarga } from './useCarga';

export interface PropsQuitar {
  nino: Nino;
  onQuitado: () => void;
  onVolver: () => void;
}

const ORDEN: Record<AlQuitar, string> = {
  sigueEnLaCuenta: 'Se quita solo de este dispositivo. En tu cuenta sigue todo, y desde allí lo puedes volver a traer. Si es lo que quieres, escribe:',
  faltaPorGuardar:
    'Lo último que ha jugado aquí todavía no está en tu cuenta, y se perdería. Si puedes, espera a que se guarde. Si aun así quieres, escribe:',
  seBorra: 'Se borra todo lo suyo: nivel, pegatinas y récords. No está en tu cuenta y no se puede recuperar. Si es lo que quieres, escribe:',
};

/** «Quitar» es solo de este dispositivo. Antes intenta guardar lo último, para que no se pierda. */
export function QuitarConCuenta({ nino, onQuitado, onVolver }: PropsQuitar) {
  const [carga] = useCarga(async () => {
    if (siSeQuita(nino.id) !== 'sigueEnLaCuenta') {
      await sincronizarDelTodo();
    }
  });
  const titulo = `Quitar a ${NOMBRES[nino.dibujo]}`;
  if (carga.tipo === 'cargando') {
    return <Esperando titulo={titulo} texto="Un momento: guardando antes lo último que ha jugado…" onVolver={onVolver} />;
  }
  return (
    <PuertaPadres
      titulo={titulo}
      orden={ORDEN[siSeQuita(nino.id)]}
      volver="Volver sin quitar nada"
      onEntrar={() => {
        quitarNino(nino.id);
        onQuitado();
      }}
      onSalir={onVolver}
    />
  );
}
