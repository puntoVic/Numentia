import { useEffect } from 'react';
import type { TipoReto } from '../api/contratos';
import { pedirLote, pedirMision, pedirPartidaFugaz } from '../api/motor';
import { respuestasDadas, retosQueFaltan, solicitudDeMision } from '../progreso/misionLocal';
import { leerConfigFugaz, leerDominio, leerProgreso, leerRango } from '../progreso/progresoLocal';
import { diaDeHoy } from '../progreso/recompensasLocal';
import {
  guardarReserva,
  guardarReservaFugaz,
  guardarReservaMision,
  leerReserva,
  leerReservaFugaz,
  leerReservaMision,
} from '../progreso/reservaLocal';
import { RETOS, retoCon } from '../progreso/retos';
import { RONDAS_POR_PARTIDA } from './fugaz';
import { estadoInicial, PROBLEMAS_POR_PARTIDA, solicitudParaMotor } from './juego';

// Prepara las próximas partidas mientras el niño no está jugando. Al motor solo se le consulta: las respuestas que
// van en la solicitud siguen sin contar, y las cuenta la próxima partida de su reto, como siempre.

let enMarcha = false;
let repetir = false;

/** Pide lo que falte en la reserva, de uno en uno. Si el servidor no responde, se deja para la próxima vez. */
export async function reponerReservas(): Promise<void> {
  if (enMarcha) {
    repetir = true; // Ha jugado mientras tanto: al terminar se mira otra vez qué falta.
    return;
  }

  enMarcha = true;
  try {
    do {
      repetir = false;
      for (const pedir of loQueFalta()) {
        await pedir();
      }
    } while (repetir);
  } catch {
    // Sin conexión, o el servidor no arranca. Se juega con lo que quede.
  } finally {
    enMarcha = false;
  }
}

/** Primero la misión, que es lo que más arriba está en el menú. */
function loQueFalta(): (() => Promise<void>)[] {
  const dia = diaDeHoy();
  const respuestas = respuestasDadas();
  const mision = leerReservaMision();
  const { cantidad } = leerConfigFugaz();

  return [
    // Aunque la de hoy ya esté hecha: así la de mañana estará lista al abrir la app.
    ...(retosQueFaltan() === 0 && (mision?.dia !== dia || mision.respuestas !== respuestas)
      ? [async () => guardarReservaMision({ dia, respuestas, ejercicios: (await pedirMision(solicitudDeMision())).ejercicios })]
      : []),

    ...retosConReserva()
      .filter((reto) => leerReserva(reto).length < PROBLEMAS_POR_PARTIDA)
      .map((reto) => async () => guardarReserva(reto, await pedirLote(solicitudDeReserva(reto)))),

    ...(leerReservaFugaz(cantidad) === null
      ? [async () => guardarReservaFugaz(cantidad, (await pedirPartidaFugaz({ cantidad, rondas: RONDAS_POR_PARTIDA })).rondas)]
      : []),
  ];
}

/** Los que ya ha jugado y los que tiene a la vista en el menú, aunque sean nuevos para él. */
function retosConReserva(): TipoReto[] {
  const enElMenu: TipoReto[] = [
    'AmigosDel10',
    'Dobles',
    retoCon('SumasHasta', leerRango('SumasHasta')),
    retoCon('RestasHasta', leerRango('RestasHasta')),
    'PuntosRelampago',
    'Balanza',
  ];
  return RETOS.filter((reto) => enElMenu.includes(reto) || leerProgreso(reto).nivel !== null);
}

/** Lo mismo que pediría al empezar una partida, pero para toda ella. */
function solicitudDeReserva(reto: TipoReto) {
  const { nivel, recientes } = leerProgreso(reto);
  return { ...solicitudParaMotor(estadoInicial(reto, nivel, recientes, leerDominio())), cantidad: PROBLEMAS_POR_PARTIDA };
}

/** Al abrir la app, al volver a ella y al acabar cada partida. */
export function useReservas(jugando: boolean): void {
  useEffect(() => {
    if (jugando) {
      return;
    }
    const reponer = () => {
      if (document.visibilityState === 'visible') {
        void reponerReservas();
      }
    };
    reponer();
    document.addEventListener('visibilitychange', reponer);
    return () => document.removeEventListener('visibilitychange', reponer);
  }, [jugando]);
}
