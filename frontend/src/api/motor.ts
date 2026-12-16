import { enviarJson } from './cliente';
import type { RespuestaLote, SolicitudLote } from './contratos';

/** El motor ajusta el nivel con las respuestas recientes y devuelve el siguiente lote de problemas. */
export function pedirLote(solicitud: SolicitudLote): Promise<RespuestaLote> {
  return enviarJson<RespuestaLote>('/api/motor/problemas/lote', solicitud);
}
