import type { TipoReto } from '../api/contratos';
import type { ConfigFugaz, Velocidad } from '../juego/fugaz';
import { type Condicion, type IdPegatina, PEGATINAS, SUMAS_PARA_RECORD_FUGAZ } from './pegatinas';
import { type Juego, juegoDe } from './retos';

// Récords y pegatinas. Lógica pura (sin React ni almacenamiento): recompensas.test.ts.

export interface Racha {
  /** Aciertos seguidos hasta la última respuesta: continúan en la siguiente partida. */
  actual: number;
  record: number;
}

/**
 * Se guardan los hechos y no las pegatinas, que se deducen de ellos. Ninguno puede disminuir (menos la racha
 * actual), así que una pegatina conseguida no se pierde aunque después baje el nivel.
 */
export interface Recompensas {
  /** El nivel más alto alcanzado en cada juego, con cualquier rango. */
  niveles: Partial<Record<Juego, number>>;
  /** Una por reto: diez aciertos hasta 10 no son lo mismo que hasta 1000. */
  rachas: Partial<Record<TipoReto, Racha>>;
  /** ¿Ha terminado alguna partida de «Números fugaces»? */
  fugazTerminada: boolean;
  /** La cantidad más alta de números que ha sumado bien con cada planeta. */
  fugaces: Partial<Record<Velocidad, number>>;
  /** Misiones terminadas y el día de la última: hay una al día, y no hace falta que sean seguidas. */
  misiones: { total: number; ultima: string };
  /** Días en los que terminó alguna partida. No hace falta que sean seguidos. */
  dias: { total: number; ultimo: string };
  /** Las pegatinas que ya se le han enseñado como nuevas. */
  vistas: IdPegatina[];
}

export const SIN_RECOMPENSAS: Recompensas = {
  niveles: {},
  rachas: {},
  fugazTerminada: false,
  fugaces: {},
  misiones: { total: 0, ultima: '' },
  dias: { total: 0, ultimo: '' },
  vistas: [],
};

export interface MarcaRecord {
  valor: number;
  /** La primera partida solo pone la marca: no hay nada que superar todavía. */
  nuevo: boolean;
}

function cumple(condicion: Condicion, r: Recompensas): boolean {
  switch (condicion.tipo) {
    case 'nivel':
      return (r.niveles[condicion.juego] ?? 0) >= condicion.nivel;
    case 'partidaFugaz':
      return r.fugazTerminada;
    case 'planeta':
      return r.fugaces[condicion.planeta] !== undefined;
    case 'misiones':
      return r.misiones.total >= condicion.misiones;
    case 'dias':
      return r.dias.total >= condicion.dias;
  }
}

export const conseguidas = (r: Recompensas): IdPegatina[] =>
  PEGATINAS.filter((p) => cumple(p.condicion, r)).map((p) => p.id);

/** Conseguidas que el niño aún no ha visto: por ejemplo, si salió a mitad de la partida en la que subió de nivel. */
export const sinVer = (r: Recompensas): IdPegatina[] => conseguidas(r).filter((id) => !r.vistas.includes(id));

export const marcarVistas = (r: Recompensas, ids: readonly IdPegatina[]): Recompensas => ({
  ...r,
  vistas: [...r.vistas, ...ids.filter((id) => !r.vistas.includes(id))],
});

export function anotarNivel(r: Recompensas, reto: TipoReto, nivel: number): Recompensas {
  const juego = juegoDe(reto);
  return nivel > (r.niveles[juego] ?? 0) ? { ...r, niveles: { ...r.niveles, [juego]: nivel } } : r;
}

const anotarDia = (r: Recompensas, hoy: string): Recompensas =>
  r.dias.ultimo === hoy ? r : { ...r, dias: { total: r.dias.total + 1, ultimo: hoy } };

export interface FinDeReto {
  recompensas: Recompensas;
  /** La racha más larga que hubo durante la partida, contando los aciertos con los que ya llegaba. */
  seguidos: number;
  record: MarcaRecord;
}

export function terminarReto(r: Recompensas, reto: TipoReto, aciertos: readonly boolean[], hoy: string): FinDeReto {
  const anterior = r.rachas[reto];
  let actual = anterior?.actual ?? 0;
  let seguidos = 0;
  for (const acierto of aciertos) {
    actual = acierto ? actual + 1 : 0;
    seguidos = Math.max(seguidos, actual);
  }

  const record = Math.max(seguidos, anterior?.record ?? 0);
  return {
    recompensas: anotarDia({ ...r, rachas: { ...r.rachas, [reto]: { actual, record } } }, hoy),
    seguidos,
    record: { valor: record, nuevo: anterior !== undefined && record > anterior.record },
  };
}

export interface FinDeFugaz {
  recompensas: Recompensas;
  /** Nulo si con ese planeta aún no ha acertado bastantes sumas en ninguna partida. */
  record: MarcaRecord | null;
}

export function terminarFugaz(r: Recompensas, { cantidad, velocidad }: ConfigFugaz, aciertos: number, hoy: string): FinDeFugaz {
  const anterior = r.fugaces[velocidad];
  const conDia = anotarDia({ ...r, fugazTerminada: true }, hoy);

  if (aciertos < SUMAS_PARA_RECORD_FUGAZ || cantidad <= (anterior ?? 0)) {
    return { recompensas: conDia, record: anterior === undefined ? null : { valor: anterior, nuevo: false } };
  }
  return {
    recompensas: { ...conDia, fugaces: { ...conDia.fugaces, [velocidad]: cantidad } },
    record: { valor: cantidad, nuevo: anterior !== undefined },
  };
}

export const misionHecha = (r: Recompensas, hoy: string): boolean => r.misiones.ultima === hoy;

/** Sin récord de aciertos seguidos: mezcla retos, y lo falsearía. */
export function terminarMision(r: Recompensas, hoy: string): Recompensas {
  const total = r.misiones.total + (misionHecha(r, hoy) ? 0 : 1);
  return anotarDia({ ...r, misiones: { total, ultima: hoy } }, hoy);
}
