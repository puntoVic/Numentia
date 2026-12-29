import type { TipoReto } from '../api/contratos';
import { CANTIDAD_MAXIMA, CANTIDAD_MINIMA, VELOCIDADES } from '../juego/fugaz';
import { almacen } from './ninosLocal';
import { PEGATINAS } from './pegatinas';
import { leerProgreso, NIVEL_MAXIMO } from './progresoLocal';
import { anotarNivel, type Racha, type Recompensas, SIN_RECOMPENSAS } from './recompensas';
import { type Juego, JUEGOS, RETOS } from './retos';

// Las recompensas se guardan en la tablet, como el resto del progreso. Lo que no se entienda se descarta.

const CLAVE = 'recompensas';

const esEntero = (n: unknown, minimo: number, maximo = Number.MAX_SAFE_INTEGER): n is number =>
  Number.isInteger(n) && (n as number) >= minimo && (n as number) <= maximo;

const esRacha = (r: unknown): r is Racha => {
  const racha = r as Partial<Racha> | null;
  return esEntero(racha?.actual, 0) && esEntero(racha?.record, racha.actual);
};

/** Solo las claves conocidas cuyo valor es válido. */
function filtrar<K extends string, V>(objeto: unknown, claves: readonly K[], esValido: (v: unknown) => v is V): Partial<Record<K, V>> {
  const origen = (objeto ?? {}) as Record<string, unknown>;
  const limpio: Partial<Record<K, V>> = {};
  for (const clave of claves) {
    const valor = origen[clave];
    if (esValido(valor)) {
      limpio[clave] = valor;
    }
  }
  return limpio;
}

export function leerRecompensas(): Recompensas {
  try {
    return entenderRecompensas(almacen.getItem(CLAVE));
  } catch {
    return SIN_RECOMPENSAS;
  }
}

/** Tal como se guardaron: aquí o en una copia de seguridad. */
export function entenderRecompensas(guardadas: string | null): Recompensas {
  try {
    const g = JSON.parse(guardadas ?? 'null') as Partial<Recompensas> | null;
    if (g === null || typeof g !== 'object') {
      return SIN_RECOMPENSAS;
    }
    return {
      niveles: filtrar(g.niveles, Object.keys(JUEGOS) as Juego[], (n) => esEntero(n, 1, NIVEL_MAXIMO)),
      rachas: filtrar(g.rachas, RETOS, esRacha),
      fugazTerminada: g.fugazTerminada === true,
      fugaces: filtrar(g.fugaces, VELOCIDADES.map((v) => v.id), (n) => esEntero(n, CANTIDAD_MINIMA, CANTIDAD_MAXIMA)),
      misiones:
        esEntero(g.misiones?.total, 0) && typeof g.misiones.ultima === 'string'
          ? { total: g.misiones.total, ultima: g.misiones.ultima }
          : SIN_RECOMPENSAS.misiones,
      dias:
        esEntero(g.dias?.total, 0) && typeof g.dias.ultimo === 'string'
          ? { total: g.dias.total, ultimo: g.dias.ultimo }
          : SIN_RECOMPENSAS.dias,
      vistas: Array.isArray(g.vistas) ? PEGATINAS.map((p) => p.id).filter((id) => g.vistas!.includes(id)) : [],
    };
  } catch {
    return SIN_RECOMPENSAS;
  }
}

export function guardarRecompensas(recompensas: Recompensas): void {
  try {
    almacen.setItem(CLAVE, JSON.stringify(recompensas));
  } catch {
    // Almacenamiento lleno o bloqueado: el juego sigue sin recordar los premios.
  }
}

/** Se llama en cuanto se alcanza el nivel: si sale a mitad de partida, la pegatina ya es suya. */
export function guardarNivelAlcanzado(reto: TipoReto, nivel: number): void {
  const antes = leerRecompensas();
  const despues = anotarNivel(antes, reto, nivel);
  if (despues !== antes) {
    guardarRecompensas(despues);
  }
}

/** Al arrancar: los niveles alcanzados antes de que hubiera pegatinas también cuentan. */
export function reconocerNivelesAnteriores(): void {
  for (const reto of RETOS) {
    const { nivel } = leerProgreso(reto);
    if (nivel !== null) {
      guardarNivelAlcanzado(reto, nivel);
    }
  }
}

/** El día en la hora de la tablet, como 2026-12-23. */
export function diaDeHoy(ahora = new Date()): string {
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${ahora.getFullYear()}-${dos(ahora.getMonth() + 1)}-${dos(ahora.getDate())}`;
}

/** El navegador puede borrar los datos de una web si le falta espacio: se le pide que estos los conserve. */
export function pedirQueNoSeBorre(): void {
  void navigator.storage?.persist?.().catch(() => false);
}
