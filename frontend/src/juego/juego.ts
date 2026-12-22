import type { Problema, ProblemaVisto, RespuestaLote, ResultadoReciente, TipoReto } from '../api/contratos';
import { cifrasMaximas } from '../progreso/retos';

// Lógica pura del juego (sin React ni red): se prueba con Vitest en juego.test.ts.

/** Una partida corta: a los 6 años la atención rinde mejor en sesiones de pocos minutos. */
export const PROBLEMAS_POR_PARTIDA = 10;

/** Lotes pequeños: el motor reajusta el nivel varias veces dentro de una misma partida. */
export const TAMANO_LOTE = 4;

/** Cuando quedan tan pocos problemas sin responder se pide el siguiente lote: nunca se espera a la red. */
export const PEDIR_CUANDO_QUEDEN = 2;

/** Respuestas recientes que se envían al motor (cubren las ventanas de subida y bajada). */
const RECIENTES_A_ENVIAR = 10;

/** Problemas que el motor no debe repetir: toda la partida cabe de sobra. */
const PROBLEMAS_A_EVITAR = 20;

export type Feedback = 'ninguno' | 'acierto' | 'fallo';

export const PAUSA_TRAS_ACIERTO_MS = 800;

/**
 * Tras un acierto se sigue solo, tras una pausa breve. Tras un fallo no hay prisa: se espera
 * a que el niño mire la ayuda visual y pulse «Seguir» (devuelve null).
 */
export const pausaAntesDeSeguir = (feedback: Feedback): number | null =>
  feedback === 'acierto' ? PAUSA_TRAS_ACIERTO_MS : null;

export interface Respuesta {
  problema: Problema;
  dada: number;
  correcta: boolean;
  tiempoMs: number;
}

export interface EstadoJuego {
  reto: TipoReto;
  /** Nivel del último lote recibido. */
  nivel: number;
  /** Respuestas de partidas anteriores, para que la dificultad continúe donde se quedó. */
  historialPrevio: ResultadoReciente[];
  /** Problemas pendientes; el primero es el que se ve en pantalla. */
  cola: Problema[];
  entrada: string;
  respuestas: Respuesta[];
  feedback: Feedback;
  pidiendoLote: boolean;
  errorConexion: boolean;
  /** Nivel recién alcanzado, mientras se muestra la celebración. */
  celebrarNivel: number | null;
}

export type Accion =
  | { tipo: 'pedirLote' }
  | { tipo: 'loteRecibido'; lote: RespuestaLote }
  | { tipo: 'errorLote' }
  | { tipo: 'reintentar' }
  | { tipo: 'teclear'; digito: number }
  | { tipo: 'borrar' }
  | { tipo: 'comprobar'; tiempoMs: number }
  | { tipo: 'siguiente' }
  | { tipo: 'ocultarCelebracion' };

export function estadoInicial(reto: TipoReto, nivel: number, historialPrevio: ResultadoReciente[] = []): EstadoJuego {
  return {
    reto,
    nivel,
    historialPrevio,
    cola: [],
    entrada: '',
    respuestas: [],
    feedback: 'ninguno',
    pidiendoLote: false,
    errorConexion: false,
    celebrarNivel: null,
  };
}

export function reducir(estado: EstadoJuego, accion: Accion): EstadoJuego {
  switch (accion.tipo) {
    case 'pedirLote':
      return { ...estado, pidiendoLote: true, errorConexion: false };

    case 'loteRecibido':
      return {
        ...estado,
        pidiendoLote: false,
        nivel: accion.lote.nivel,
        cola: [...estado.cola, ...accion.lote.problemas],
        celebrarNivel: accion.lote.cambio === 'Sube' ? accion.lote.nivel : estado.celebrarNivel,
      };

    case 'errorLote':
      return { ...estado, pidiendoLote: false, errorConexion: true };

    case 'reintentar':
      return { ...estado, errorConexion: false };

    case 'teclear': {
      if (estado.feedback !== 'ninguno' || !estado.cola[0] || estado.entrada.length >= cifrasMaximas(estado.reto)) {
        return estado;
      }
      const digito = String(accion.digito);
      return { ...estado, entrada: estado.entrada === '0' ? digito : estado.entrada + digito };
    }

    case 'borrar':
      return estado.feedback === 'ninguno' ? { ...estado, entrada: estado.entrada.slice(0, -1) } : estado;

    case 'comprobar': {
      const actual = estado.cola[0];
      if (!actual || estado.feedback !== 'ninguno' || estado.entrada === '') {
        return estado;
      }
      const dada = Number(estado.entrada);
      const correcta = dada === actual.respuestaCorrecta;
      return {
        ...estado,
        feedback: correcta ? 'acierto' : 'fallo',
        respuestas: [...estado.respuestas, { problema: actual, dada, correcta, tiempoMs: Math.round(accion.tiempoMs) }],
      };
    }

    case 'siguiente':
      return estado.feedback === 'ninguno'
        ? estado
        : { ...estado, cola: estado.cola.slice(1), entrada: '', feedback: 'ninguno' };

    case 'ocultarCelebracion':
      return { ...estado, celebrarNivel: null };
  }
}

export const problemaActual = (estado: EstadoJuego): Problema | undefined => estado.cola[0];

export const partidaTerminada = (estado: EstadoJuego): boolean =>
  estado.respuestas.length >= PROBLEMAS_POR_PARTIDA && estado.feedback === 'ninguno';

/** Cuántos problemas pedir ahora al motor (0 = no hace falta pedir). */
export function cantidadAPedir(estado: EstadoJuego): number {
  if (estado.pidiendoLote || estado.errorConexion) {
    return 0;
  }

  const sinResponder = estado.cola.length - (estado.feedback === 'ninguno' ? 0 : 1);
  const faltan = PROBLEMAS_POR_PARTIDA - estado.respuestas.length - sinResponder;

  return faltan > 0 && sinResponder <= PEDIR_CUANDO_QUEDEN ? Math.min(TAMANO_LOTE, faltan) : 0;
}

export function recientesParaMotor(estado: EstadoJuego): ResultadoReciente[] {
  const deEstaPartida = estado.respuestas.map((r) => ({
    nivel: r.problema.nivel,
    correcto: r.correcta,
    tiempoMs: r.tiempoMs,
  }));
  return [...estado.historialPrevio, ...deEstaPartida].slice(-RECIENTES_A_ENVIAR);
}

/** Lo ya respondido y lo que espera en cola, en orden: el último es el que el motor no debe repetir justo después. */
export function vistosParaMotor(estado: EstadoJuego): ProblemaVisto[] {
  const respondidos = estado.respuestas.map((r) => r.problema);
  const enCola = estado.feedback === 'ninguno' ? estado.cola : estado.cola.slice(1);
  return [...respondidos, ...enCola]
    .slice(-PROBLEMAS_A_EVITAR)
    .map(({ a, operador, b, incognita }) => ({ a, operador, b, incognita }));
}

export interface Resumen {
  total: number;
  aciertos: number;
  rachaMaxima: number;
  tiempoMedioMs: number;
  estrellas: 1 | 2 | 3;
}

/**
 * Mismas reglas que <c>Metrica</c> en el dominio .NET (estrellas incluidas).
 * Sirve para cualquier modo: solo necesita si cada respuesta fue correcta y cuánto tardó.
 * Cuando la API de sesiones exista, este resumen vendrá del servidor.
 */
export function resumir(respuestas: readonly Pick<Respuesta, 'correcta' | 'tiempoMs'>[]): Resumen {
  let racha = 0;
  let rachaMaxima = 0;
  for (const r of respuestas) {
    racha = r.correcta ? racha + 1 : 0;
    rachaMaxima = Math.max(rachaMaxima, racha);
  }

  const total = respuestas.length;
  const aciertos = respuestas.filter((r) => r.correcta).length;
  const precision = total === 0 ? 0 : aciertos / total;
  const tiempoTotal = respuestas.reduce((suma, r) => suma + r.tiempoMs, 0);

  return {
    total,
    aciertos,
    rachaMaxima,
    tiempoMedioMs: total === 0 ? 0 : Math.round(tiempoTotal / total),
    estrellas: precision >= 0.9 ? 3 : precision >= 0.7 ? 2 : 1,
  };
}
