import type { EjercicioMision, NivelApoyo, OtroLado, Problema, ProblemaVisto, RespuestaLote, SerieFugaz, TipoReto } from '../api/contratos';
import { mismoProblema, PROBLEMAS_POR_PARTIDA } from '../juego/juego';
import { RONDAS_POR_PARTIDA } from '../juego/fugaz';
import { almacen } from './ninosLocal';
import { RETOS } from './retos';

// Ejercicios pedidos de antemano y guardados en la tablet. El servidor se apaga cuando nadie juega y tarda en
// arrancar: con esto la partida empieza al momento, y también se puede jugar sin conexión.
// Quien los pide es juego/reponer.ts.

const claveReto = (reto: TipoReto) => `reserva:${reto}`;
const CLAVE_MISION = 'reserva:mision';
const claveFugaz = (cantidad: number) => `reserva:fugaz:${cantidad}`;

// ── Retos ──

/** Los ejercicios guardados de un reto, sin los que ya ha respondido. */
export function leerReserva(reto: TipoReto): EjercicioMision[] {
  const guardados = leer(claveReto(reto));
  return Array.isArray(guardados) ? guardados.filter(esEjercicio).filter((e) => e.reto === reto) : [];
}

export function guardarReserva(reto: TipoReto, { problemas, apoyo }: Pick<RespuestaLote, 'problemas' | 'apoyo'>): void {
  guardar(claveReto(reto), problemas.map((problema): EjercicioMision => ({ reto, apoyo, problema })));
}

/** Uno a uno, según los responde: si se cierra la app a mitad de partida, los demás siguen sirviendo. */
export function gastarDeReserva(reto: TipoReto, gastado: ProblemaVisto): void {
  const reserva = leerReserva(reto);
  const indice = reserva.findIndex((e) => mismoProblema(e.problema, gastado));
  if (indice >= 0) {
    guardar(claveReto(reto), reserva.filter((_, i) => i !== indice));
  }
}

// ── Misión de hoy ──

export interface ReservaMision {
  /** Con qué se preparó: si cambia, conviene preparar otra. La que hay sirve mientras no llegue. */
  dia: string;
  respuestas: number;
  ejercicios: EjercicioMision[];
}

/** Entera o nada: con menos ejercicios no se podría terminar. */
export function leerReservaMision(): ReservaMision | null {
  const g = leer(CLAVE_MISION) as Partial<ReservaMision> | null;
  const ejercicios = Array.isArray(g?.ejercicios) ? g.ejercicios.filter(esEjercicio) : [];
  return ejercicios.length >= PROBLEMAS_POR_PARTIDA ? { dia: String(g?.dia), respuestas: Number(g?.respuestas), ejercicios } : null;
}

export const guardarReservaMision = (reserva: ReservaMision): void => guardar(CLAVE_MISION, reserva);

export const borrarReservaMision = (): void => borrar(CLAVE_MISION);

// ── Números fugaces ──

/** Una partida para cada cantidad de números que haya elegido. */
export function leerReservaFugaz(cantidad: number): SerieFugaz[] | null {
  const series = leer(claveFugaz(cantidad));
  return Array.isArray(series) && series.length === RONDAS_POR_PARTIDA && series.every((s) => esSerie(s, cantidad)) ? series : null;
}

export const guardarReservaFugaz = (cantidad: number, series: SerieFugaz[]): void => guardar(claveFugaz(cantidad), series);

export const borrarReservaFugaz = (cantidad: number): void => borrar(claveFugaz(cantidad));

// ── Almacenamiento: lo que no se entienda se descarta, y se vuelve a pedir ──

function leer(clave: string): unknown {
  try {
    return JSON.parse(almacen.getItem(clave) ?? 'null');
  } catch {
    return null;
  }
}

function guardar(clave: string, valor: unknown): void {
  try {
    almacen.setItem(clave, JSON.stringify(valor));
  } catch {
    // Almacenamiento lleno o bloqueado: se juega igual, pero esperando al servidor.
  }
}

function borrar(clave: string): void {
  try {
    almacen.removeItem(clave);
  } catch {
    // Almacenamiento bloqueado: tampoco había nada guardado.
  }
}

const APOYOS: readonly NivelApoyo[] = ['Completo', 'Semitransparente', 'Abstracto'];

const esOperador = (o: unknown): boolean => o === 'Suma' || o === 'Resta';

const esOtroLado = (o: Partial<OtroLado> | null): boolean => [o?.a, o?.b].every(Number.isInteger) && esOperador(o?.operador);

const esProblema = (p: Partial<Problema> | null | undefined): p is Problema =>
  [p?.a, p?.b, p?.resultado, p?.nivel, p?.respuestaCorrecta].every(Number.isInteger) &&
  esOperador(p!.operador) &&
  ['Resultado', 'PrimerTermino', 'SegundoTermino', 'Signo'].includes(p!.incognita ?? '') &&
  (p!.otroLado === undefined ? p!.incognita !== 'Signo' : esOtroLado(p!.otroLado)) &&
  typeof p!.enunciado === 'string';

const esEjercicio = (e: Partial<EjercicioMision> | null): e is EjercicioMision =>
  RETOS.includes(e?.reto as TipoReto) && APOYOS.includes(e?.apoyo as NivelApoyo) && esProblema(e?.problema);

const esSerie = (s: Partial<SerieFugaz> | null, cantidad: number): s is SerieFugaz =>
  Array.isArray(s?.numeros) &&
  s.numeros.length === cantidad &&
  s.numeros.every(Number.isInteger) &&
  s.suma === s.numeros.reduce((suma, n) => suma + n, 0);
