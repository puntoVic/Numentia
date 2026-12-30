import { type Apartado, ponerTodo, sacarTodo } from './ninosLocal';
import type { Recompensas } from './recompensas';
import { diaDeHoy, entenderRecompensas } from './recompensasLocal';

// Una copia de lo que han conseguido los niños de este dispositivo, en un archivo que se queda el adulto. La app no la
// manda a ningún sitio: solo escribe el archivo y lo vuelve a leer.

/** Sube solo si una versión anterior ya no puede entender el archivo. Las copias antiguas se tienen que leer siempre. */
const FORMATO = 1;

const LEEME = 'Copia de seguridad de Numentia. Para recuperarla: Padres, Copia de seguridad, Elegir el archivo.';

export interface Copia {
  /** Cuándo se hizo, como la da `toISOString`. */
  hecha: string;
  ninos: Apartado[];
}

// ── El archivo ──

/** Chrome no deja compartir un .json, y sí un .txt. */
export const nombreDelArchivo = (): string => `numentia-${diaDeHoy()}.txt`;

export const escribirCopia = (): string =>
  JSON.stringify({ leeme: LEEME, app: 'numentia', formato: FORMATO, hecha: new Date().toISOString(), ninos: sacarTodo() }, null, 1);

export type Lectura = { tipo: 'copia'; copia: Copia } | { tipo: 'noEs' } | { tipo: 'masNueva' };

const NO_ES: Lectura = { tipo: 'noEs' };

/** El archivo lo elige una persona: puede ser cualquier cosa, estar a medias o venir de otra versión. */
export function entenderCopia(texto: string): Lectura {
  try {
    const c = JSON.parse(texto) as (Partial<Copia> & { app?: unknown; formato?: number }) | null;
    if (c?.app !== 'numentia' || !Number.isInteger(c.formato)) {
      return NO_ES;
    }
    if (c.formato! > FORMATO) {
      return { tipo: 'masNueva' };
    }
    const { hecha, ninos } = c;
    return esFecha(hecha) && sonApartados(ninos) ? { tipo: 'copia', copia: { hecha, ninos } } : NO_ES;
  } catch {
    return NO_ES;
  }
}

const esFecha = (f: unknown): f is string => typeof f === 'string' && !Number.isNaN(Date.parse(f));

const sonApartados = (ninos: unknown): ninos is Apartado[] =>
  Array.isArray(ninos) && ninos.length > 0 && ninos.every(esApartado) && new Set(ninos.map((n) => n.id)).size === ninos.length;

/** También lo que llega de la cuenta: antes de ponerlo aquí tiene que tener la forma de lo de un niño. */
export const esApartado = (a: Partial<Apartado> | null): a is Apartado =>
  Number.isInteger(a?.id) &&
  a!.id! > 0 &&
  typeof a!.dibujo === 'string' &&
  typeof a!.datos === 'object' &&
  a!.datos !== null &&
  Object.entries(a!.datos).every(([clave, valor]) => DE_UN_NINO.test(clave) && typeof valor === 'string');

/** Ni la lista ni lo de otro niño, que empiezan igual que lo del primero. */
const DE_UN_NINO = /^(?!ninos?(:|$))[\w:-]{1,60}$/;

export const recompensasDe = ({ datos }: Apartado): Recompensas => entenderRecompensas(datos.recompensas ?? null);

const diasDe = (nino: Apartado): number => recompensasDe(nino).dias.total;

/** Si al cambiar esto por la copia se pierden partidas que ella no tiene. */
export const hayPartidasDespues = ({ hecha, ninos }: Copia, ahora: readonly Apartado[]): boolean =>
  ahora.some((nino) => {
    const enLaCopia = ninos.find((n) => n.id === nino.id);
    return recompensasDe(nino).dias.ultimo > diaDeHoy(new Date(hecha)) || diasDe(nino) > (enLaCopia ? diasDe(enLaCopia) : 0);
  });

/** En un dispositivo nuevo. */
export const nadaGuardado = (): boolean => sacarTodo().every(({ datos }) => Object.keys(datos).length === 0);

export const nadieHaTerminado = (): boolean => sacarTodo().every((nino) => diasDe(nino) === 0);

// ── Lo que este dispositivo recuerda de sus copias. Va aparte de lo de los niños: no se copia a sí mismo ──

const CLAVE_ULTIMA = 'numentia:copia';
const CLAVE_ANTES = 'numentia:antes';

export interface UltimaCopia {
  hecha: string;
  /** Cuántos días de juego llevaba cada niño. */
  dias: Record<number, number>;
}

/** Lo que había aquí antes de recuperar una copia. */
export interface Antes extends Copia {
  ultima: UltimaCopia | null;
}

function leer<T extends { hecha: string }>(clave: string): T | null {
  try {
    const guardado = JSON.parse(localStorage.getItem(clave) ?? 'null') as T | null;
    return esFecha(guardado?.hecha) ? guardado : null;
  } catch {
    return null;
  }
}

function guardarUltima(ultima: UltimaCopia | null): void {
  try {
    if (ultima) {
      localStorage.setItem(CLAVE_ULTIMA, JSON.stringify(ultima));
    } else {
      localStorage.removeItem(CLAVE_ULTIMA);
    }
  } catch {
    // Almacenamiento lleno o bloqueado: como mucho, avisará antes de tiempo.
  }
}

const loQueLleva = ({ hecha, ninos }: Copia): UltimaCopia => ({ hecha, dias: Object.fromEntries(ninos.map((n) => [n.id, diasDe(n)])) });

export const ultimaCopia = (): UltimaCopia | null => leer<UltimaCopia>(CLAVE_ULTIMA);

export const apuntarCopia = (): void => guardarUltima(loQueLleva({ hecha: new Date().toISOString(), ninos: sacarTodo() }));

const DIAS_PARA_AVISAR = 10;

/** Días jugados que se perderían con el dispositivo, si ya son bastantes para decirlo. Del niño que más lleve. */
export function diasSinCopia(): number | null {
  const copiados = ultimaCopia()?.dias ?? {};
  const dias = Math.max(...sacarTodo().map((nino) => diasDe(nino) - (copiados[nino.id] ?? 0)));
  return dias >= DIAS_PARA_AVISAR ? dias : null;
}

// ── Recuperar ──

export const DIAS_PARA_VOLVER = 7;

export function loDeAntes(): Antes | null {
  const antes = leer<Antes>(CLAVE_ANTES);
  return antes && sonApartados(antes.ninos) && Math.abs(Date.now() - Date.parse(antes.hecha)) < DIAS_PARA_VOLVER * 86_400_000 ? antes : null;
}

/**
 * Cambia todo lo de aquí por lo de la copia, o por lo de antes. Primero guarda lo que hay, para poder volver aunque se
 * apague a medias. Si no cabe, lo deja todo como estaba y devuelve `false`.
 */
export function recuperar(copia: Copia | Antes): boolean {
  if (!apartandoLoDeAntes(nadaGuardado() ? null : sacarTodo(), () => ponerTodo(copia.ninos))) {
    return false;
  }
  // Lo que viene de una copia ya está en una copia.
  guardarUltima('ultima' in copia ? copia.ultima : loQueLleva(copia));
  return true;
}

/** Guarda lo que se va a dejar, para poder volver a ello, y hace el cambio. Si algo no cabe, no cambia nada. */
export function apartandoLoDeAntes(ninos: Apartado[] | null, cambiar: () => void): boolean {
  const guardarAntes = (texto: string | null) =>
    texto === null ? localStorage.removeItem(CLAVE_ANTES) : localStorage.setItem(CLAVE_ANTES, texto);
  try {
    const anterior = localStorage.getItem(CLAVE_ANTES);
    guardarAntes(ninos && JSON.stringify({ hecha: new Date().toISOString(), ninos, ultima: ultimaCopia() } satisfies Antes));
    try {
      cambiar();
      return true;
    } catch {
      guardarAntes(anterior);
      return false;
    }
  } catch {
    return false;
  }
}
