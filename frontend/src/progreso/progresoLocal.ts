import type { ResultadoReciente, TipoReto } from '../api/contratos';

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
