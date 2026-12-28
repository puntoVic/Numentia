import type { DominioHabilidad, TipoReto } from '../api/contratos';
import type { DiaDeDiario, Fallo, Practica } from './diarioLocal';
import { habilidadDe, UMBRAL_DOMINADA } from './habilidades';
import { type Paso, pasoDe, queEntrena, tituloDe } from './pasos';
import { NIVEL_MAXIMO, type ProgresoReto } from './progresoLocal';
import { diaDeHoy } from './recompensasLocal';
import { type Juego, juegoDe, JUEGOS, type JuegoConRango, RETOS } from './retos';

// Qué se cuenta a los padres. Lógica pura (sin React ni almacenamiento): resumenPadres.test.ts.

/** Lo que hay guardado en la tablet, ya leído. */
export interface Guardado {
  /** Como 2026-12-28. */
  hoy: string;
  /** Del día más antiguo al más reciente. */
  diario: readonly DiaDeDiario[];
  dominio: readonly DominioHabilidad[];
  progreso: (reto: TipoReto) => ProgresoReto;
  /** De sumas y restas se enseña un rango: el último elegido. */
  elegido: (juego: JuegoConRango) => TipoReto;
}

export type EstadoPaso = 'sale' | 'practica' | 'descubrir';

export interface PasoJugado extends Paso {
  estado: EstadoPaso;
  /** El último día que lo practicó, si se sabe. */
  ultimoDia: string | null;
}

export interface FilaJuego {
  juego: Juego;
  titulo: string;
  color: string;
  que: string;
  pasos: PasoJugado[];
  /** Lo que sabe de los otros rangos que ha jugado. */
  otros: { titulo: string; salen: number }[];
}

export type Foco =
  | { tipo: 'cuesta'; paso: Paso; color: string; fallos: number; respuestas: number; cuentas: string[] }
  | { tipo: 'sigue'; paso: Paso; color: string }
  /** Todavía no hay respuestas recientes suficientes para decir nada. */
  | { tipo: 'pronto' }
  /** Domina todo lo que ha jugado. */
  | { tipo: 'todo' };

export interface ResumenPadres {
  semana: { dias: ('jugo' | 'no' | 'falta')[]; ejercicios: number; aciertos: number };
  foco: Foco;
  /** El juego para casa: el de lo que le cuesta o, si no hay nada, el de lo que toca ahora. */
  casa: string;
  juegos: FilaJuego[];
}

/** Lo que falló hace un mes puede que ya le salga. */
const DIAS_RECIENTES = 14;

/** Dos partidas: con menos, los fallos pueden ser de aprender cómo se juega. */
const RESPUESTAS_PARA_OPINAR = 20;

// Cuándo algo «le cuesta». Son un punto de partida razonado, no una medida.
const RESPUESTAS_MINIMAS = 5;
const FALLOS_MINIMOS = 2;
/** Fallar una de cada cinco es lo normal mientras se aprende. */
const PARTE_FALLADA = 0.25;

const CUENTAS_A_ENSENAR = 3;

const JUEGOS_EN_ORDEN = Object.keys(JUEGOS) as Juego[];

export function resumirParaPadres(guardado: Guardado): ResumenPadres {
  const foco = elegirFoco(guardado);
  return {
    semana: semana(guardado),
    foco,
    casa: 'paso' in foco ? foco.paso.casa : (loQueToca(guardado)?.paso ?? pasoDe('AmigosDel10', 1)).casa,
    juegos: JUEGOS_EN_ORDEN.map((juego) => fila(guardado, juego)),
  };
}

export const haJugado = ({ diario, dominio, progreso }: Guardado): boolean =>
  diario.length > 0 || dominio.length > 0 || RETOS.some((reto) => progreso(reto).recientes.length > 0);

// ── Esta semana ──

function semana({ hoy, diario }: Guardado): ResumenPadres['semana'] {
  const lunes = sumarDias(hoy, -((fecha(hoy).getUTCDay() + 6) % 7));
  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
  const jugados = diario.filter((d) => dias.includes(d.dia));
  const marcas = jugados.flatMap((d) => [...d.retos, d.fugaces]);
  return {
    dias: dias.map((dia) => (jugados.some((d) => d.dia === dia) ? 'jugo' : dia >= hoy ? 'falta' : 'no')),
    ejercicios: sumar(marcas, (m) => m.respuestas),
    aciertos: sumar(marcas, (m) => m.aciertos),
  };
}

// ── Qué le cuesta ──

interface Reciente {
  reto: TipoReto;
  nivel: number;
  respuestas: number;
  aciertos: number;
  fallos: readonly Fallo[];
}

/** Lo de las dos últimas semanas, lo más reciente primero. Junta los rangos que practican la misma habilidad. */
function practicado({ hoy, diario }: Guardado): Reciente[] {
  const desde = sumarDias(hoy, 1 - DIAS_RECIENTES);
  const porHabilidad = new Map<string, Reciente>();
  const practicas: Practica[] = diario.filter((d) => d.dia >= desde && d.dia <= hoy).flatMap((d) => d.retos);

  for (const p of practicas.reverse()) {
    const habilidad = habilidadDe(p.reto, p.nivel);
    const hasta = porHabilidad.get(habilidad);
    porHabilidad.set(
      habilidad,
      hasta
        ? {
            ...hasta,
            respuestas: hasta.respuestas + p.respuestas,
            aciertos: hasta.aciertos + p.aciertos,
            fallos: [...hasta.fallos, ...p.fallos],
          }
        : p,
    );
  }
  return [...porHabilidad.values()];
}

function elegirFoco(guardado: Guardado): Foco {
  const recientes = practicado(guardado);
  if (sumar(recientes, (p) => p.respuestas) < RESPUESTAS_PARA_OPINAR) {
    return { tipo: 'pronto' };
  }

  const parteFallada = (p: Reciente) => 1 - p.aciertos / p.respuestas;

  const [peor] = recientes
    .filter(
      (p) =>
        p.respuestas >= RESPUESTAS_MINIMAS &&
        p.respuestas - p.aciertos >= FALLOS_MINIMOS &&
        parteFallada(p) >= PARTE_FALLADA &&
        estadoDe(guardado, p.reto, p.nivel) !== 'sale',
    )
    .sort((x, y) => parteFallada(y) - parteFallada(x)); // A igualdad, queda delante lo más reciente.

  if (peor) {
    return {
      tipo: 'cuesta',
      ...conColor(peor.reto, peor.nivel),
      fallos: peor.respuestas - peor.aciertos,
      respuestas: peor.respuestas,
      cuentas: masFalladas(peor.fallos),
    };
  }

  const siguiente = loQueToca(guardado);
  return siguiente ? { tipo: 'sigue', ...siguiente } : { tipo: 'todo' };
}

/** Lo primero que le queda por dominar del último juego que practicó o, si ya lo domina, del anterior. */
function loQueToca(guardado: Guardado): { paso: Paso; color: string } | null {
  const jugados = RETOS.filter((reto) => guardado.progreso(reto).nivel !== null);
  for (const reto of new Set([...practicado(guardado).map((p) => p.reto), ...jugados])) {
    for (let nivel = guardado.progreso(reto).nivel ?? 1; nivel <= NIVEL_MAXIMO; nivel++) {
      if (estadoDe(guardado, reto, nivel) !== 'sale') {
        return conColor(reto, nivel);
      }
    }
  }
  return null;
}

const conColor = (reto: TipoReto, nivel: number) => ({ paso: pasoDe(reto, nivel), color: JUEGOS[juegoDe(reto)].color });

function masFalladas(fallos: readonly Fallo[]): string[] {
  const veces = new Map<string, number>();
  for (const f of fallos) {
    veces.set(f.cuenta, (veces.get(f.cuenta) ?? 0) + f.veces);
  }
  return [...veces].sort(([, x], [, y]) => y - x).slice(0, CUENTAS_A_ENSENAR).map(([cuenta]) => cuenta);
}

// ── Qué le va saliendo ──

function estadoDe(guardado: Guardado, reto: TipoReto, nivel: number): EstadoPaso {
  const habilidad = habilidadDe(reto, nivel);
  const conocida = guardado.dominio.find((d) => d.habilidad === habilidad);
  if (conocida) {
    return conocida.probabilidad >= UMBRAL_DOMINADA ? 'sale' : 'practica';
  }
  const { nivel: actual, recientes } = guardado.progreso(reto);
  // Los niveles que pasó antes de que se guardara el dominio, el 22/12/2026.
  if (actual !== null && nivel < actual) {
    return 'sale';
  }
  // Lo que respondió y el motor aún no ha contado.
  return recientes.some((r) => r.nivel === nivel) || ultimoDia(guardado, reto, nivel) !== null ? 'practica' : 'descubrir';
}

function fila(guardado: Guardado, juego: Juego): FilaJuego {
  const conRango = juego === 'SumasHasta' || juego === 'RestasHasta';
  const reto = conRango ? guardado.elegido(juego) : juego;
  const niveles = Array.from({ length: NIVEL_MAXIMO }, (_, i) => i + 1);

  return {
    juego,
    titulo: tituloDe(reto),
    color: JUEGOS[juego].color,
    que: queEntrena(reto),
    pasos: niveles.map((nivel) => ({
      ...pasoDe(reto, nivel),
      estado: estadoDe(guardado, reto, nivel),
      ultimoDia: ultimoDia(guardado, reto, nivel),
    })),
    otros: RETOS.filter((r) => r !== reto && juegoDe(r) === juego && guardado.progreso(r).nivel !== null).map((r) => ({
      titulo: tituloDe(r),
      salen: niveles.filter((nivel) => estadoDe(guardado, r, nivel) === 'sale').length,
    })),
  };
}

/** El motor cuenta las respuestas más tarde: el diario puede saber de un día más reciente. */
function ultimoDia({ diario, dominio }: Guardado, reto: TipoReto, nivel: number): string | null {
  const habilidad = habilidadDe(reto, nivel);
  const contada = dominio.find((d) => d.habilidad === habilidad)?.practicadaEn;
  const anotada = diario.filter((d) => d.retos.some((p) => habilidadDe(p.reto, p.nivel) === habilidad)).at(-1)?.dia;
  const dias = [contada && diaDeHoy(new Date(contada)), anotada].filter((d) => d !== undefined && d !== '').sort();
  return dias.at(-1) ?? null;
}

// ── Fechas ──

/** Los días se cuentan en hora universal: así el cambio de hora no hace un día de 23 horas. */
const fecha = (dia: string) => new Date(`${dia}T00:00:00Z`);

function sumarDias(dia: string, dias: number): string {
  const f = fecha(dia);
  f.setUTCDate(f.getUTCDate() + dias);
  return f.toISOString().slice(0, 10);
}

/** «hoy», «ayer», «hace 3 días», «hace 2 semanas»… */
export function haceCuanto(dia: string, hoy: string): string {
  const dias = Math.round((fecha(hoy).getTime() - fecha(dia).getTime()) / 86_400_000);
  if (dias <= 0) return 'hoy';
  if (dias === 1) return 'ayer';
  if (dias < 7) return `hace ${dias} días`;
  if (dias < 14) return 'hace una semana';
  if (dias < 60) return `hace ${Math.floor(dias / 7)} semanas`;
  return 'hace más de dos meses';
}

/** Con pocas, las que son; desde 10, de cada 10: «84 ejercicios» no hace falta dividirlos de cabeza. */
export function contarAciertos(ejercicios: number, aciertos: number): string {
  if (ejercicios === 0) return 'Todavía no ha jugado.';
  if (ejercicios === 1) return aciertos === 1 ? '1 ejercicio, bien a la primera.' : '1 ejercicio.';
  if (aciertos === ejercicios) return `${ejercicios} ejercicios, todos bien a la primera.`;
  if (aciertos === 0) return `${ejercicios} ejercicios.`;
  if (ejercicios < 10) return `${ejercicios} ejercicios, ${aciertos} bien a la primera.`;
  // Ni «10 de cada 10» si falló alguno, ni «0» si acertó alguno.
  const deCada10 = Math.min(9, Math.max(1, Math.round((aciertos * 10) / ejercicios)));
  return `${ejercicios} ejercicios. De cada 10, ${deCada10} bien a la primera.`;
}

const sumar = <T>(lista: readonly T[], valor: (x: T) => number): number => lista.reduce((suma, x) => suma + valor(x), 0);
