import { useEffect } from 'react';
import type { TipoReto } from '../api/contratos';
import { pedirLote, pedirMision, pedirPartidaFugaz } from '../api/motor';
import { respuestasDadas, retosQueFaltan, solicitudDeMision } from '../progreso/misionLocal';
import { turnoActual } from '../progreso/ninosLocal';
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
import { type Juego, JUEGOS, RETOS, retoCon } from '../progreso/retos';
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
      const turno = turnoActual();
      for (const pedir of loQueFalta()) {
        const guardar = await pedir();
        if (turnoActual() !== turno) {
          repetir = true; // Mientras llegaba ha cambiado quién juega o se ha recuperado una copia: esto ya no es suyo.
          break;
        }
        guardar();
      }
    } while (repetir);
  } catch {
    // Sin conexión, o el servidor no arranca. Se juega con lo que quede.
  } finally {
    enMarcha = false;
  }
}

/** Lo pide, y devuelve cómo guardarlo. */
type Pedido = () => Promise<() => void>;

/** Primero la misión, que es lo que más arriba está en el menú. */
function loQueFalta(): Pedido[] {
  const dia = diaDeHoy();
  const respuestas = respuestasDadas();
  const mision = leerReservaMision();
  const { cantidad } = leerConfigFugaz();

  const pedirLaMision: Pedido = async () => {
    const { ejercicios } = await pedirMision(solicitudDeMision());
    return () => guardarReservaMision({ dia, respuestas, ejercicios });
  };
  const pedirReto = (reto: TipoReto): Pedido => async () => {
    const lote = await pedirLote(solicitudDeReserva(reto));
    return () => guardarReserva(reto, lote);
  };
  const pedirFugaz: Pedido = async () => {
    const { rondas } = await pedirPartidaFugaz({ cantidad, rondas: RONDAS_POR_PARTIDA });
    return () => guardarReservaFugaz(cantidad, rondas);
  };

  return [
    // Aunque la de hoy ya esté hecha: así la de mañana estará lista al abrir la app.
    ...(retosQueFaltan() === 0 && (mision?.dia !== dia || mision.respuestas !== respuestas) ? [pedirLaMision] : []),

    ...retosConReserva()
      .filter((reto) => leerReserva(reto).length < PROBLEMAS_POR_PARTIDA)
      .map(pedirReto),

    ...(leerReservaFugaz(cantidad) === null ? [pedirFugaz] : []),
  ];
}

/** Los que ya ha jugado y los que tiene a la vista en el menú, aunque sean nuevos para él. */
function retosConReserva(): TipoReto[] {
  const juegos = Object.keys(JUEGOS) as Juego[];
  const enElMenu = juegos.map((j) => (j === 'SumasHasta' || j === 'RestasHasta' ? retoCon(j, leerRango(j)) : j));
  return RETOS.filter((reto) => enElMenu.includes(reto) || leerProgreso(reto).nivel !== null);
}

/** Lo mismo que pediría al empezar una partida, pero para toda ella. */
function solicitudDeReserva(reto: TipoReto) {
  const { nivel, recientes } = leerProgreso(reto);
  return { ...solicitudParaMotor(estadoInicial(reto, nivel, recientes, leerDominio())), cantidad: PROBLEMAS_POR_PARTIDA };
}

/** Al abrir la app, al volver a ella, al acabar cada partida y al elegir quién juega. */
export function useReservas(enPausa: boolean): void {
  const turno = turnoActual(); // Tras borrarlo todo o recuperar una copia no queda ninguna, y no siempre se pasa por una pausa.
  useEffect(() => {
    if (enPausa) {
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
  }, [enPausa, turno]);
}
