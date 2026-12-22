import type { SerieFugaz } from '../api/contratos';
import { type Resumen, resumir } from './juego';

// «Números fugaces»: los números aparecen uno tras otro y se desvanecen; hay que teclear
// la suma antes de que desaparezca el último. Cada número se solapa un momento con el siguiente.
// Lógica pura (sin React ni red): fugaz.test.ts.

/** Planetas según lo que tardan en dar una vuelta sobre sí mismos: cuanto más larga, más despacio va el juego. */
export type Velocidad = 'venus' | 'tierra' | 'jupiter';

export interface InfoVelocidad {
  id: Velocidad;
  nombre: string;
  /** Lo que tarda el planeta en dar una vuelta: la curiosidad que se cuenta al elegir. */
  vuelta: string;
  /** Cuánto tiempo se ve cada número (el último, algo más: ver tiempoDeNumero). */
  duracionMs: number;
  /** Cuánto tiempo se ven a la vez un número y el siguiente. */
  solapeMs: number;
}

export const VELOCIDADES: readonly InfoVelocidad[] = [
  { id: 'venus', nombre: 'Venus', vuelta: '243 días', duracionMs: 4000, solapeMs: 1000 },
  { id: 'tierra', nombre: 'Tierra', vuelta: '24 horas', duracionMs: 3000, solapeMs: 1000 },
  { id: 'jupiter', nombre: 'Júpiter', vuelta: '10 horas', duracionMs: 2000, solapeMs: 500 },
];

export function infoVelocidad(id: Velocidad): InfoVelocidad {
  const info = VELOCIDADES.find((v) => v.id === id);
  if (!info) {
    throw new Error(`Velocidad desconocida: ${id}`);
  }
  return info;
}

/** El último número se queda más tiempo: es el que queda para terminar la suma y teclearla. */
const EXTRA_ULTIMO_MS = 2000;

/** La suma más grande es 10 × 9 = 90. */
const MAX_CIFRAS = 2;

export interface TiempoNumero {
  /** Desde que aparece hasta que se apaga del todo. */
  duracionMs: number;
  /** Desde que aparece hasta que sale el siguiente. El último no tiene siguiente. */
  relevoMs: number | null;
}

export function tiempoDeNumero({ duracionMs, solapeMs }: InfoVelocidad, esUltimo: boolean): TiempoNumero {
  return esUltimo ? { duracionMs: duracionMs + EXTRA_ULTIMO_MS, relevoMs: null } : { duracionMs, relevoMs: duracionMs - solapeMs };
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

export const CONFIG_INICIAL: ConfigFugaz = { cantidad: 3, velocidad: 'venus' };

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
  /** Índice del último número que ha aparecido (en la fase «mostrando»). */
  visible: number;
  /** Cuántos números se han apagado ya: los que hay en pantalla van de aquí a `visible`. */
  apagados: number;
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
  /** Al número `indice` le queda solo el solape: sale el siguiente. */
  | { tipo: 'relevo'; indice: number }
  /** El número `indice` se apagó del todo. Si era el último, se acabó el tiempo. */
  | { tipo: 'numeroApagado'; indice: number; tiempoMs: number }
  | { tipo: 'teclear'; digito: number }
  | { tipo: 'borrar' }
  | { tipo: 'comprobar'; tiempoMs: number };

export const estadoInicialFugaz = (): EstadoFugaz => ({
  series: [],
  ronda: 0,
  fase: 'cargando',
  visible: -1,
  apagados: 0,
  huecos: [],
  entrada: '',
  jugadas: [],
});

export const serieActual = (estado: EstadoFugaz): SerieFugaz | undefined => estado.series[estado.ronda];

/** Índices de los números que se ven ahora: uno, o dos durante el solape. */
export function numerosEnPantalla(estado: EstadoFugaz): number[] {
  return estado.fase === 'mostrando'
    ? Array.from({ length: estado.visible - estado.apagados + 1 }, (_, i) => estado.apagados + i)
    : [];
}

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
        : { ...estado, ronda, fase: 'mostrando', visible: 0, apagados: 0, huecos: accion.huecos, entrada: '' };
    }

    case 'relevo':
      return estado.fase === 'mostrando' && accion.indice === estado.visible && !ultimoVisible(estado)
        ? { ...estado, visible: estado.visible + 1 }
        : estado;

    case 'numeroApagado': {
      const serie = serieActual(estado);
      if (estado.fase !== 'mostrando' || !serie || accion.indice < estado.apagados) {
        return estado;
      }
      if (accion.indice < serie.numeros.length - 1) {
        // Siempre queda un número en pantalla, aunque el aviso de relevo no hubiera llegado.
        const apagados = accion.indice + 1;
        return { ...estado, apagados, visible: Math.max(estado.visible, apagados) };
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
    apagados: 0,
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
