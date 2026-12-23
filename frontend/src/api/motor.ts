import { enviarJson } from './cliente';
import type { PartidaFugaz, RespuestaLote, SolicitudLote, SolicitudPartidaFugaz } from './contratos';

/** El motor cuenta las respuestas nuevas, decide el nivel y devuelve el siguiente lote de problemas. */
export function pedirLote(solicitud: SolicitudLote): Promise<RespuestaLote> {
  return enviarJson<RespuestaLote>('/api/motor/problemas/lote', solicitud);
}

/** Todas las rondas de una partida de «Números fugaces» de una vez. */
export function pedirPartidaFugaz(solicitud: SolicitudPartidaFugaz): Promise<PartidaFugaz> {
  return enviarJson<PartidaFugaz>('/api/motor/fugaces/partida', solicitud);
}
