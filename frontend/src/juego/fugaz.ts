import type { SerieFugaz } from '../api/contratos';
import { MAX_CIFRAS, type Resumen, resumir } from './juego';

// «Números fugaces»: los números aparecen uno tras otro y se desvanecen; hay que teclear
// la suma antes de que desaparezca el último. Lógica pura (sin React ni red): fugaz.test.ts.

export type Velocidad = 'tortuga' | 'conejo' | 'guepardo';

export interface InfoVelocidad {
  id: Velocidad;
  nombre: string;
  emoji: string;
  /** Cuánto tiempo se ve cada número. */
  duracionMs: number;
}

export const VELOCIDADES: readonly InfoVelocidad[] = [
  { id: 'tortuga', nombre: 'Tortuga', emoji: '🐢', duracionMs: 3000 },
  { id: 'conejo', nombre: 'Conejo', emoji: '🐇', duracionMs: 2000 },
  { id: 'guepardo', nombre: 'Guepardo', emoji: '🐆', duracionMs: 1000 },
];

export function infoVelocidad(id: Velocidad): InfoVelocidad {
  const info = VELOCIDADES.find((v) => v.id === id);
  if (!info) {
    throw new Error(`Velocidad desconocida: ${id}`);
  }
  return info;
}

/** Los mismos límites que valida el motor (SerieFugaz.MinimoNumeros / MaximoNumeros). */
export const CANTIDAD_MINIMA = 2;
export const CANTIDAD_MAXIMA = 10;

export const RONDAS_POR_PARTIDA = 5;

/** Huecos de la pantalla donde puede salir un número: 3 columnas × 2 filas. */
export const HUECOS = 6;

export interface ConfigFugaz {
  cantidad: number;
  velocidad: Velocidad;
}

export const CONFIG_INICIAL: ConfigFugaz = { cantidad: 3, velocidad: 'tortuga' };

/**
 * cargando → preparada → mostrando → resuelta → mostrando (siguiente ronda) → … → resuelta (última).
 * «error» si el motor no responde.
 */
export type FaseFugaz = 'cargando' | 'error' | 'preparada' | 'mostrando' | 'resuelta';

/** «tiempo»: se apagó el último número sin la suma tecleada. No es un fallo: no se castiga. */
export type Desenlace = 'acierto' | 'fallo' | 'tiempo';

export interface RondaJugada {
  serie: SerieFugaz;
  dada: number | null;
  desenlace: Desenlace;
  /** Desde que aparece el último número hasta la respuesta (o hasta que se apaga). */
  tiempoMs: number;
}

export interface EstadoFugaz {
  series: SerieFugaz[];
  ronda: number;
  fase: FaseFugaz;
  /** Índice del número que se ve ahora (en la fase «mostrando»). */
  visible: number;
  /** Hueco de pantalla de cada número de la ronda. */
  huecos: number[];
  entrada: string;
  jugadas: RondaJugada[];
}

export type AccionFugaz =
  | { tipo: 'partidaRecibida'; series: SerieFugaz[] }
  | { tipo: 'errorPartida' }
  | { tipo: 'reintentar' }
  | { tipo: 'empezar'; huecos: number[] }
  /** Se apagó el número visible: sale el siguiente o, si era el último, se acabó el tiempo. */
  | { tipo: 'numeroApagado'; tiempoMs: number }
  | { tipo: 'teclear'; digito: number }
  | { tipo: 'borrar' }
  | { tipo: 'comprobar'; tiempoMs: number };

export const estadoInicialFugaz = (): EstadoFugaz => ({
  series: [],
  ronda: 0,
  fase: 'cargando',
  visible: -1,
  huecos: [],
  entrada: '',
  jugadas: [],
});

export const serieActual = (estado: EstadoFugaz): SerieFugaz | undefined => estado.series[estado.ronda];

/** ¿Está en pantalla el último número de la ronda? Desde ese momento corre el tiempo para responder. */
export function ultimoVisible(estado: EstadoFugaz): boolean {
  const serie = serieActual(estado);
  return estado.fase === 'mostrando' && serie !== undefined && estado.visible === serie.numeros.length - 1;
}

/** Se teclea desde el primer número, pero solo se comprueba cuando ya ha salido el último. */
export const puedeComprobar = (estado: EstadoFugaz): boolean => ultimoVisible(estado) && estado.entrada !== '';

export const quedanRondas = (estado: EstadoFugaz): boolean => estado.ronda < estado.series.length - 1;

export const partidaTerminadaFugaz = (estado: EstadoFugaz): boolean =>
  estado.fase === 'resuelta' && !quedanRondas(estado);

export function reducirFugaz(estado: EstadoFugaz, accion: AccionFugaz): EstadoFugaz {
  switch (accion.tipo) {
    case 'partidaRecibida':
      return { ...estado, series: accion.series, ronda: 0, fase: 'preparada' };

    case 'errorPartida':
      return { ...estado, fase: 'error' };

    case 'reintentar':
      return estado.fase === 'error' ? { ...estado, fase: 'cargando' } : estado;

    case 'empezar': {
      // La primera ronda arranca desde «preparada»; las demás, al terminar la anterior.
      const ronda =
        estado.fase === 'preparada' ? estado.ronda : estado.fase === 'resuelta' && quedanRondas(estado) ? estado.ronda + 1 : null;
      return ronda === null
        ? estado
        : { ...estado, ronda, fase: 'mostrando', visible: 0, huecos: accion.huecos, entrada: '' };
    }

    case 'numeroApagado': {
      if (estado.fase !== 'mostrando') {
        return estado;
      }
      const serie = serieActual(estado);
      if (!ultimoVisible(estado) || !serie) {
        return { ...estado, visible: estado.visible + 1 };
      }
      // Lo que cuenta es teclear la suma a tiempo: si ya estaba escrita, es un acierto aunque no pulsara ✓.
      const dada = estado.entrada === '' ? null : Number(estado.entrada);
      return resolver(estado, serie, dada, dada === serie.suma ? 'acierto' : 'tiempo', accion.tiempoMs);
    }

    case 'teclear': {
      if (estado.fase !== 'mostrando' || estado.entrada.length >= MAX_CIFRAS) {
        return estado;
      }
      const digito = String(accion.digito);
      return { ...estado, entrada: estado.entrada === '0' ? digito : estado.entrada + digito };
    }

    case 'borrar':
      return estado.fase === 'mostrando' ? { ...estado, entrada: estado.entrada.slice(0, -1) } : estado;

    case 'comprobar': {
      const serie = serieActual(estado);
      if (!puedeComprobar(estado) || !serie) {
        return estado;
      }
      const dada = Number(estado.entrada);
      return resolver(estado, serie, dada, dada === serie.suma ? 'acierto' : 'fallo', accion.tiempoMs);
    }
  }
}

function resolver(estado: EstadoFugaz, serie: SerieFugaz, dada: number | null, desenlace: Desenlace, tiempoMs: number): EstadoFugaz {
  return {
    ...estado,
    fase: 'resuelta',
    visible: -1,
    jugadas: [...estado.jugadas, { serie, dada, desenlace, tiempoMs: Math.round(tiempoMs) }],
  };
}

/** Un hueco al azar para cada número, sin repetir el del número anterior: así se nota que es otro. */
export function huecosAlAzar(cantidad: number, azar: () => number = Math.random): number[] {
  const huecos: number[] = [];
  for (let i = 0; i < cantidad; i++) {
    const anterior = huecos[i - 1];
    if (anterior === undefined) {
      huecos.push(Math.floor(azar() * HUECOS));
    } else {
      const hueco = Math.floor(azar() * (HUECOS - 1));
      huecos.push(hueco >= anterior ? hueco + 1 : hueco);
    }
  }
  return huecos;
}

/** Las mismas estrellas que en los retos: 5/5 → 3, 4/5 → 2, menos → 1. */
export const resumirFugaz = (jugadas: readonly RondaJugada[]): Resumen =>
  resumir(jugadas.map((j) => ({ correcta: j.desenlace === 'acierto', tiempoMs: j.tiempoMs })));
