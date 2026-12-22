import { type Rango, RANGOS, type ResultadoReciente, type TipoReto } from '../api/contratos';
import { CANTIDAD_MAXIMA, CANTIDAD_MINIMA, CONFIG_INICIAL, type ConfigFugaz, type Velocidad, VELOCIDADES } from '../juego/fugaz';
import type { JuegoConRango } from './retos';

/**
 * Nivel y últimas respuestas de cada reto, guardados en la tablet.
 * Se envían al motor al empezar el siguiente reto, para que la dificultad siga donde se quedó.
 * Cuando exista la API de perfiles y sesiones (Cosmos DB), este progreso vivirá en el servidor.
 */
export interface ProgresoReto {
  nivel: number;
  recientes: ResultadoReciente[];
}

const NIVEL_MINIMO = 1;
const NIVEL_MAXIMO = 5;

const clave = (reto: TipoReto) => `calculo-mental:progreso:${reto}`;

export function leerProgreso(reto: TipoReto): ProgresoReto {
  try {
    const guardado = JSON.parse(localStorage.getItem(clave(reto)) ?? 'null') as Partial<ProgresoReto> | null;
    const nivel = guardado?.nivel;
    return {
      nivel: Number.isInteger(nivel) && nivel! >= NIVEL_MINIMO && nivel! <= NIVEL_MAXIMO ? nivel! : NIVEL_MINIMO,
      recientes: Array.isArray(guardado?.recientes) ? guardado.recientes : [],
    };
  } catch {
    return { nivel: NIVEL_MINIMO, recientes: [] };
  }
}

export function guardarProgreso(reto: TipoReto, progreso: ProgresoReto): void {
  try {
    localStorage.setItem(clave(reto), JSON.stringify(progreso));
  } catch {
    // Almacenamiento lleno o bloqueado: el juego sigue, solo se pierde la memoria del nivel.
  }
}

const claveRango = (juego: JuegoConRango) => `calculo-mental:rango:${juego}`;

/** El último rango elegido en sumas o en restas: es el que se propone y el del ejemplo del menú. */
export function leerRango(juego: JuegoConRango): Rango {
  try {
    const guardado = Number(localStorage.getItem(claveRango(juego)));
    return RANGOS.find((r) => r === guardado) ?? RANGOS[0];
  } catch {
    return RANGOS[0];
  }
}

export function guardarRango(juego: JuegoConRango, rango: Rango): void {
  try {
    localStorage.setItem(claveRango(juego), String(rango));
  } catch {
    // Sin almacenamiento: la próxima vez se vuelve a elegir.
  }
}

const CLAVE_CONFIG_FUGAZ = 'calculo-mental:fugaz:config';

/** Las velocidades se llamaron así hasta el 22/12/2026: lo que ya guardó la tablet sigue valiendo. */
const NOMBRES_ANTIGUOS: Record<string, Velocidad> = { tortuga: 'venus', conejo: 'tierra', guepardo: 'jupiter' };

/** La última configuración de «Números fugaces»: así no hay que elegirla cada vez. */
export function leerConfigFugaz(): ConfigFugaz {
  try {
    const guardada = JSON.parse(localStorage.getItem(CLAVE_CONFIG_FUGAZ) ?? 'null') as { cantidad?: number; velocidad?: string } | null;
    const cantidad = guardada?.cantidad;
    const velocidad = NOMBRES_ANTIGUOS[guardada?.velocidad ?? ''] ?? guardada?.velocidad;
    return {
      cantidad:
        Number.isInteger(cantidad) && cantidad! >= CANTIDAD_MINIMA && cantidad! <= CANTIDAD_MAXIMA ? cantidad! : CONFIG_INICIAL.cantidad,
      velocidad: VELOCIDADES.find((v) => v.id === velocidad)?.id ?? CONFIG_INICIAL.velocidad,
    };
  } catch {
    return CONFIG_INICIAL;
  }
}

export function guardarConfigFugaz(config: ConfigFugaz): void {
  try {
    localStorage.setItem(CLAVE_CONFIG_FUGAZ, JSON.stringify(config));
  } catch {
    // Sin almacenamiento: la próxima vez se vuelve a elegir.
  }
}
