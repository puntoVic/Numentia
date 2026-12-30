import type { TipoReto } from '../api/contratos';
import { cuentaDe } from '../juego/cuenta';
import type { Respuesta } from '../juego/juego';
import { almacen } from './ninosLocal';
import { NIVEL_MAXIMO } from './progresoLocal';
import { diaDeHoy } from './recompensasLocal';
import { RETOS } from './retos';

// Qué practicó cada día y qué cuentas falló. El dominio dice cuánto sabe, pero no cuándo jugó ni en qué se equivocó.
// Lo lee la vista para padres, y no sale de la tablet si un adulto no abre una cuenta (src/cuenta).

export interface Fallo {
  /** Tal como se lee: «8 + 5». */
  cuenta: string;
  veces: number;
}

/** Lo que hizo en un nivel de un reto durante un día. Solo cuenta el primer intento, como en el motor. */
export interface Practica {
  reto: TipoReto;
  nivel: number;
  respuestas: number;
  aciertos: number;
  fallos: Fallo[];
}

export interface DiaDeDiario {
  /** Como 2026-12-28, en la hora de la tablet. */
  dia: string;
  /** La última, al final. */
  retos: Practica[];
  /** «Números fugaces» no tiene niveles: basta con cuántas rondas. */
  fugaces: { respuestas: number; aciertos: number };
}

const CLAVE = 'diario';

/**
 * Ocho semanas si juega a diario. Son días jugados y no fechas: si la tablet se queda sin batería y vuelve con el
 * reloj en otro año, no se borra nada.
 */
export const DIAS_GUARDADOS = 56;

/** Del más antiguo al más reciente. */
export function leerDiario(): DiaDeDiario[] {
  try {
    const guardado = JSON.parse(almacen.getItem(CLAVE) ?? '[]') as unknown;
    return Array.isArray(guardado) ? guardado.filter(esDia).map((d) => ({ ...d, retos: d.retos.filter(esPractica) })) : [];
  } catch {
    return [];
  }
}

export function anotarReto({ problema, correcta, respondidoEn }: Pick<Respuesta, 'problema' | 'correcta' | 'respondidoEn'>): void {
  const { reto, nivel } = problema;
  anotar(diaDeHoy(new Date(respondidoEn)), (dia) => {
    const esta = (p: Practica) => p.reto === reto && p.nivel === nivel;
    const antes = dia.retos.find(esta) ?? { reto, nivel, respuestas: 0, aciertos: 0, fallos: [] };
    const despues: Practica = {
      ...antes,
      respuestas: antes.respuestas + 1,
      aciertos: antes.aciertos + (correcta ? 1 : 0),
      fallos: correcta ? antes.fallos : conFallo(antes.fallos, cuentaDe(problema, reto)),
    };
    return { ...dia, retos: [...dia.retos.filter((p) => !esta(p)), despues] };
  });
}

export function anotarRondaFugaz(acierto: boolean): void {
  anotar(diaDeHoy(), (dia) => ({
    ...dia,
    fugaces: { respuestas: dia.fugaces.respuestas + 1, aciertos: dia.fugaces.aciertos + (acierto ? 1 : 0) },
  }));
}

function anotar(hoy: string, cambiar: (dia: DiaDeDiario) => DiaDeDiario): void {
  const diario = leerDiario();
  const dia = diario.find((d) => d.dia === hoy) ?? { dia: hoy, retos: [], fugaces: { respuestas: 0, aciertos: 0 } };
  const nuevo = [...diario.filter((d) => d !== dia), cambiar(dia)].sort((x, y) => (x.dia < y.dia ? -1 : 1));
  try {
    almacen.setItem(CLAVE, JSON.stringify(nuevo.slice(-DIAS_GUARDADOS)));
  } catch {
    // Almacenamiento lleno o bloqueado: el juego sigue, y ese día se queda sin anotar.
  }
}

const conFallo = (fallos: readonly Fallo[], cuenta: string): Fallo[] => {
  const veces = fallos.find((f) => f.cuenta === cuenta)?.veces ?? 0;
  return [...fallos.filter((f) => f.cuenta !== cuenta), { cuenta, veces: veces + 1 }];
};

// Lo que no se entienda se descarta: un dato estropeado no puede dejar sin vista a los padres.

const esMarca = (m: { respuestas?: unknown; aciertos?: unknown } | null | undefined): boolean =>
  Number.isInteger(m?.respuestas) &&
  Number.isInteger(m?.aciertos) &&
  (m!.aciertos as number) >= 0 &&
  (m!.aciertos as number) <= (m!.respuestas as number);

const esDia = (d: Partial<DiaDeDiario> | null): d is DiaDeDiario =>
  /^\d{4}-\d{2}-\d{2}$/.test(d?.dia ?? '') && Array.isArray(d!.retos) && esMarca(d!.fugaces);

const esPractica = (p: Partial<Practica> | null): p is Practica =>
  RETOS.includes(p?.reto as TipoReto) &&
  Number.isInteger(p!.nivel) &&
  p!.nivel! >= 1 &&
  p!.nivel! <= NIVEL_MAXIMO &&
  esMarca(p) &&
  Array.isArray(p!.fallos) &&
  p!.fallos.every((f) => typeof f?.cuenta === 'string' && Number.isInteger(f.veces) && f.veces > 0);
