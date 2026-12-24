import { enviarJson } from './cliente';
import type { Mision, PartidaFugaz, RespuestaLote, SolicitudLote, SolicitudMision, SolicitudPartidaFugaz } from './contratos';

/** El motor cuenta las respuestas nuevas, decide el nivel y devuelve el siguiente lote de problemas. */
export function pedirLote(solicitud: SolicitudLote): Promise<RespuestaLote> {
  return enviarJson<RespuestaLote>('/api/motor/problemas/lote', solicitud);
}

/** Los diez ejercicios de la misión de hoy, elegidos entre lo que ya ha practicado. */
export function pedirMision(solicitud: SolicitudMision): Promise<Mision> {
  return enviarJson<Mision>('/api/motor/problemas/mision', solicitud);
}

/** Todas las rondas de una partida de «Números fugaces» de una vez. */
export function pedirPartidaFugaz(solicitud: SolicitudPartidaFugaz): Promise<PartidaFugaz> {
  return enviarJson<PartidaFugaz>('/api/motor/fugaces/partida', solicitud);
}
