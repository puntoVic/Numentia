import { type DominioHabilidad, type Rango, RANGOS, type ResultadoReciente, type TipoReto } from '../api/contratos';
import { CANTIDAD_MAXIMA, CANTIDAD_MINIMA, CONFIG_INICIAL, type ConfigFugaz, type Velocidad, VELOCIDADES } from '../juego/fugaz';
import { TIEMPO_MAXIMO_RESPUESTA_MS } from '../juego/juego';
import { almacen } from './ninosLocal';
import type { JuegoConRango } from './retos';

/**
 * Lo que la tablet guarda de cada reto, para quien está jugando. Aquí está siempre el progreso con el que se juega: la cuenta,
 * si un adulto la abre, solo guarda una copia y la lleva a otros dispositivos (src/cuenta).
 */
export interface ProgresoReto {
  /** Nulo si nunca ha jugado a este reto. */
  nivel: number | null;
  /**
   * Respuestas que el motor aún no ha contado en el dominio. Hasta el 22/12/2026 eran las diez últimas:
   * lo que ya había guardado se cuenta la primera vez y sirve de punto de partida.
   */
  recientes: ResultadoReciente[];
}

const NIVEL_MINIMO = 1;
export const NIVEL_MAXIMO = 5;

const clave = (reto: TipoReto) => `progreso:${reto}`;

export function leerProgreso(reto: TipoReto): ProgresoReto {
  try {
    const guardado = JSON.parse(almacen.getItem(clave(reto)) ?? 'null') as Partial<ProgresoReto> | null;
    return {
      nivel: esNivel(guardado?.nivel) ? guardado.nivel : null,
      recientes: Array.isArray(guardado?.recientes) ? guardado.recientes.filter(esResultado).map(admitido) : [],
    };
  } catch {
    return { nivel: null, recientes: [] };
  }
}

/** El nivel que se enseña en el menú: quien no ha jugado ve el primero. */
export const leerNivel = (reto: TipoReto): number => leerProgreso(reto).nivel ?? NIVEL_MINIMO;

// Un dato estropeado se descarta aquí: el motor rechazaría toda la solicitud y el reto quedaría bloqueado.

const esNivel = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= NIVEL_MINIMO && (n as number) <= NIVEL_MAXIMO;

const esResultado = (r: Partial<ResultadoReciente> | null): r is ResultadoReciente =>
  esNivel(r?.nivel) && typeof r?.correcto === 'boolean' && Number.isInteger(r.tiempoMs) && r.tiempoMs! >= 0;

/**
 * Las versiones anteriores guardaban el tiempo sin límite, y el motor no admitía más de diez minutos.
 * Tampoco guardaban la fecha: sin ella, o si no se entiende, la respuesta cuenta igual.
 */
const admitido = ({ nivel, correcto, tiempoMs, respondidoEn }: ResultadoReciente): ResultadoReciente => ({
  nivel,
  correcto,
  tiempoMs: Math.min(tiempoMs, TIEMPO_MAXIMO_RESPUESTA_MS),
  ...(typeof respondidoEn === 'string' && !Number.isNaN(Date.parse(respondidoEn)) && { respondidoEn }),
});

const CLAVE_DOMINIO = 'dominio';

/** Todas las habilidades juntas, y no por reto: «hasta 50» y «hasta 100» comparten las suyas. */
export function leerDominio(): DominioHabilidad[] {
  try {
    const guardado = JSON.parse(almacen.getItem(CLAVE_DOMINIO) ?? '[]') as unknown;
    return Array.isArray(guardado) ? guardado.filter(esDominio) : [];
  } catch {
    return [];
  }
}

export function guardarDominio(dominio: DominioHabilidad[]): void {
  try {
    almacen.setItem(CLAVE_DOMINIO, JSON.stringify(dominio));
  } catch {
    // Almacenamiento lleno o bloqueado: el motor empieza a conocerlo de nuevo la próxima vez.
  }
}

const esDominio = (d: Partial<DominioHabilidad> | null): d is DominioHabilidad =>
  /^[a-z0-9]+(-[a-z0-9]+)*$/.test(d?.habilidad ?? '') &&
  d!.habilidad!.length <= 60 &&
  Number.isFinite(d?.probabilidad) &&
  d!.probabilidad! >= 0 &&
  d!.probabilidad! <= 1 &&
  Number.isInteger(d?.respuestas) &&
  d!.respuestas! >= 1 &&
  !Number.isNaN(Date.parse(d?.practicadaEn ?? ''));

export function guardarProgreso(reto: TipoReto, progreso: ProgresoReto): void {
  try {
    almacen.setItem(clave(reto), JSON.stringify(progreso));
  } catch {
    // Almacenamiento lleno o bloqueado: el juego sigue, solo se pierde la memoria del nivel.
  }
}

const claveRango = (juego: JuegoConRango) => `rango:${juego}`;

/** El último rango elegido en sumas o en restas: es el que se propone y el del ejemplo del menú. */
export function leerRango(juego: JuegoConRango): Rango {
  try {
    const guardado = Number(almacen.getItem(claveRango(juego)));
    return RANGOS.find((r) => r === guardado) ?? RANGOS[0];
  } catch {
    return RANGOS[0];
  }
}

export function guardarRango(juego: JuegoConRango, rango: Rango): void {
  try {
    almacen.setItem(claveRango(juego), String(rango));
  } catch {
    // Sin almacenamiento: la próxima vez se vuelve a elegir.
  }
}

const CLAVE_CONFIG_FUGAZ = 'fugaz:config';

/** Las velocidades se llamaron así hasta el 22/12/2026: lo que ya guardó la tablet sigue valiendo. */
const NOMBRES_ANTIGUOS: Record<string, Velocidad> = { tortuga: 'venus', conejo: 'tierra', guepardo: 'jupiter' };

/** La última configuración de «Números fugaces»: así no hay que elegirla cada vez. */
export function leerConfigFugaz(): ConfigFugaz {
  try {
    const guardada = JSON.parse(almacen.getItem(CLAVE_CONFIG_FUGAZ) ?? 'null') as { cantidad?: number; velocidad?: string } | null;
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
    almacen.setItem(CLAVE_CONFIG_FUGAZ, JSON.stringify(config));
  } catch {
    // Sin almacenamiento: la próxima vez se vuelve a elegir.
  }
}
