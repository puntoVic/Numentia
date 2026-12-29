import type {
  DominioHabilidad,
  EjercicioMision,
  NivelApoyo,
  Problema,
  ProblemaVisto,
  RespuestaLote,
  ResultadoReciente,
  SolicitudLote,
  TipoReto,
} from '../api/contratos';
import { cifrasMaximas } from '../progreso/retos';

// Lógica pura del juego (sin React ni red): se prueba con Vitest en juego.test.ts.

/** Una partida corta: a los 6 años la atención rinde mejor en sesiones de pocos minutos. */
export const PROBLEMAS_POR_PARTIDA = 10;

/** Lotes pequeños: el motor reajusta el nivel varias veces dentro de una misma partida. */
export const TAMANO_LOTE = 4;

/** Cuando quedan tan pocos problemas sin responder se pide el siguiente lote: nunca se espera a la red. */
export const PEDIR_CUANDO_QUEDEN = 2;

/** Respuestas de un reto que el motor admite por solicitud. Si hay más, van en la siguiente. */
export const MAXIMO_SIN_CONTAR = 50;

/** Más tiempo no dice nada nuevo: el niño dejó el ejercicio a medias. */
export const TIEMPO_MAXIMO_RESPUESTA_MS = 600_000;

/** Problemas que el motor no debe repetir: toda la partida cabe de sobra. */
const PROBLEMAS_A_EVITAR = 20;

export type Feedback = 'ninguno' | 'acierto' | 'fallo';

export const PAUSA_TRAS_ACIERTO_MS = 800;

/** Donde hay algo que mirar tras acertar: cómo se nivelan los platos, o cuánto valía cada carta. */
export const PAUSA_PARA_MIRAR_MS = 1500;

const CON_ALGO_QUE_MIRAR: readonly (TipoReto | undefined)[] = ['Balanza', 'Duelo'];

/**
 * Tras un acierto se sigue solo, tras una pausa breve. Tras un fallo no hay prisa: se espera
 * a que el niño mire la ayuda visual y pulse «Seguir» (devuelve null).
 */
export const pausaAntesDeSeguir = (feedback: Feedback, reto?: TipoReto): number | null =>
  feedback !== 'acierto' ? null : CON_ALGO_QUE_MIRAR.includes(reto) ? PAUSA_PARA_MIRAR_MS : PAUSA_TRAS_ACIERTO_MS;

export interface Respuesta {
  problema: ProblemaEnCola;
  dada: number;
  correcta: boolean;
  tiempoMs: number;
  respondidoEn: string;
}

/** Un problema con su reto y el dibujo que le toca: en la cola conviven problemas de lotes y de retos distintos. */
export type ProblemaEnCola = Problema & {
  reto: TipoReto;
  apoyo: NivelApoyo;
  /** Estaba guardado en la tablet: entretiene la espera, y deja su sitio en cuanto el motor manda el lote. */
  deReserva?: true;
};

/** Lo común a cualquier partida de problemas: la de un reto y la misión de hoy. */
export interface EstadoPartida {
  /** Problemas pendientes; el primero es el que se ve en pantalla. */
  cola: ProblemaEnCola[];
  entrada: string;
  respuestas: Respuesta[];
  feedback: Feedback;
  pidiendoLote: boolean;
  errorConexion: boolean;
}

export interface EstadoJuego extends EstadoPartida {
  reto: TipoReto;
  /** Nivel del último lote recibido, o nulo si nunca ha jugado a este reto. */
  nivel: number | null;
  /** Lo que se sabe de cada habilidad, también de las de otros retos: algunas se comparten. */
  dominio: DominioHabilidad[];
  /** Respuestas que el motor aún no ha contado, incluidas las que quedaron de otra partida. */
  sinContar: ResultadoReciente[];
  /** Nivel recién alcanzado, mientras se muestra la celebración. */
  celebrarNivel: number | null;
}

export type AccionPartida =
  | { tipo: 'pedirLote' }
  | { tipo: 'errorLote' }
  | { tipo: 'reintentar' }
  | { tipo: 'teclear'; digito: number }
  | { tipo: 'borrar' }
  | { tipo: 'comprobar'; tiempoMs: number; respondidoEn: string }
  /** De un solo toque, sin teclear antes. */
  | { tipo: 'responder'; dada: number; tiempoMs: number; respondidoEn: string }
  | { tipo: 'siguiente' };

export type Accion =
  | AccionPartida
  /** `contadas`: cuántas respuestas iban en la solicitud. Las que diera después siguen sin contar. */
  | { tipo: 'loteRecibido'; lote: RespuestaLote; contadas: number }
  | { tipo: 'ocultarCelebracion' };

export const estadoInicialPartida = (): EstadoPartida => ({
  cola: [],
  entrada: '',
  respuestas: [],
  feedback: 'ninguno',
  pidiendoLote: false,
  errorConexion: false,
});

export function estadoInicial(
  reto: TipoReto,
  nivel: number | null,
  sinContar: ResultadoReciente[] = [],
  dominio: DominioHabilidad[] = [],
  reserva: EjercicioMision[] = [],
): EstadoJuego {
  const cola = reserva.map(({ problema, apoyo }): ProblemaEnCola => ({ ...problema, reto, apoyo, deReserva: true }));
  return { ...estadoInicialPartida(), cola, reto, nivel, dominio, sinContar, celebrarNivel: null };
}

export function reducir(estado: EstadoJuego, accion: Accion): EstadoJuego {
  switch (accion.tipo) {
    case 'loteRecibido':
      return {
        ...estado,
        pidiendoLote: false,
        nivel: accion.lote.nivel,
        dominio: conCambios(estado.dominio, accion.lote.dominio),
        sinContar: estado.sinContar.slice(accion.contadas),
        cola: conLote(estado, accion.lote),
        celebrarNivel: accion.lote.cambio === 'Sube' ? accion.lote.nivel : estado.celebrarNivel,
      };

    case 'comprobar':
    case 'responder': {
      const despues = reducirPartida(estado, accion);
      return despues === estado
        ? estado
        : { ...despues, sinContar: [...estado.sinContar, paraContar(despues.respuestas[despues.respuestas.length - 1]!)] };
    }

    case 'ocultarCelebracion':
      return { ...estado, celebrarNivel: null };

    default:
      return reducirPartida(estado, accion);
  }
}

/** El lote ocupa el sitio de la reserva: el motor lo ha elegido con las últimas respuestas. */
function conLote(estado: EstadoJuego, { problemas, apoyo }: RespuestaLote): ProblemaEnCola[] {
  const cola = sinReserva(estado);
  const nuevos = problemas.map((p): ProblemaEnCola => ({ ...p, reto: estado.reto, apoyo }));
  // Mientras llegaba, el niño puede haber avanzado hasta un problema que el motor no sabía que debía evitar.
  const anterior = cola.at(-1) ?? estado.respuestas.at(-1)?.problema;
  const [primero, ...resto] = nuevos;
  return anterior && primero && mismoProblema(anterior, primero) ? [...cola, ...resto, primero] : [...cola, ...nuevos];
}

/** Lo que se va a jugar seguro: el problema que está en pantalla y los que ha mandado el motor en esta partida. */
const sinReserva = ({ cola }: EstadoJuego): ProblemaEnCola[] => cola.filter((p, i) => i === 0 || !p.deReserva);

export const mismoProblema = (x: ProblemaVisto, y: ProblemaVisto): boolean =>
  x.a === y.a &&
  x.operador === y.operador &&
  x.b === y.b &&
  x.incognita === y.incognita &&
  x.otroLado?.a === y.otroLado?.a &&
  x.otroLado?.operador === y.otroLado?.operador &&
  x.otroLado?.b === y.otroLado?.b;

/** Lo tecleado con una cifra más, si cabe. */
export const conDigito = (entrada: string, digito: number, cifras: number): string =>
  entrada.length >= cifras ? entrada : entrada === '0' ? String(digito) : `${entrada}${digito}`;

export function reducirPartida<E extends EstadoPartida>(estado: E, accion: AccionPartida): E {
  switch (accion.tipo) {
    case 'pedirLote':
      return { ...estado, pidiendoLote: true, errorConexion: false };

    case 'errorLote':
      return { ...estado, pidiendoLote: false, errorConexion: true };

    case 'reintentar':
      return { ...estado, errorConexion: false };

    case 'teclear': {
      const actual = estado.cola[0];
      return estado.feedback !== 'ninguno' || !actual
        ? estado
        : { ...estado, entrada: conDigito(estado.entrada, accion.digito, cifrasMaximas(actual.reto)) };
    }

    case 'borrar':
      return estado.feedback === 'ninguno' ? { ...estado, entrada: estado.entrada.slice(0, -1) } : estado;

    case 'comprobar':
      return estado.entrada === '' ? estado : conRespuesta(estado, Number(estado.entrada), accion);

    case 'responder':
      return conRespuesta(estado, accion.dada, accion);

    case 'siguiente':
      return estado.feedback === 'ninguno'
        ? estado
        : { ...estado, cola: estado.cola.slice(1), entrada: '', feedback: 'ninguno' };
  }
}

function conRespuesta<E extends EstadoPartida>(estado: E, dada: number, { tiempoMs, respondidoEn }: Pick<Respuesta, 'tiempoMs' | 'respondidoEn'>): E {
  const problema = estado.cola[0];
  if (!problema || estado.feedback !== 'ninguno') {
    return estado;
  }
  const correcta = dada === problema.respuestaCorrecta;
  const respuesta: Respuesta = { problema, dada, correcta, tiempoMs: Math.min(Math.round(tiempoMs), TIEMPO_MAXIMO_RESPUESTA_MS), respondidoEn };
  return { ...estado, feedback: correcta ? 'acierto' : 'fallo', respuestas: [...estado.respuestas, respuesta] };
}

/** Una respuesta tal como la cuenta el motor. */
export const paraContar = ({ problema, correcta, tiempoMs, respondidoEn }: Respuesta): ResultadoReciente => ({
  nivel: problema.nivel,
  correcto: correcta,
  tiempoMs,
  respondidoEn,
});

/** Las habilidades que devuelve el motor sustituyen a las guardadas; las demás se quedan como estaban. */
function conCambios(guardadas: DominioHabilidad[], cambiadas: DominioHabilidad[]): DominioHabilidad[] {
  const nombres = new Set(cambiadas.map((d) => d.habilidad));
  return [...guardadas.filter((d) => !nombres.has(d.habilidad)), ...cambiadas];
}

export const problemaActual = (estado: EstadoPartida): ProblemaEnCola | undefined => estado.cola[0];

/** Cuál de los ejercicios de la partida está en pantalla, contando desde cero. No cambia al responderlo. */
export const numeroDeEjercicio = (estado: EstadoPartida): number => estado.respuestas.length - (estado.feedback === 'ninguno' ? 0 : 1);

export const partidaTerminada = (estado: EstadoPartida): boolean =>
  estado.respuestas.length >= PROBLEMAS_POR_PARTIDA && estado.feedback === 'ninguno';

/** Cuántos problemas pedir ahora al motor (0 = no hace falta pedir). */
export function cantidadAPedir(estado: EstadoJuego): number {
  if (estado.pidiendoLote || estado.errorConexion) {
    return 0;
  }

  const sinResponder = sinReserva(estado).length - (estado.feedback === 'ninguno' ? 0 : 1);
  const faltan = PROBLEMAS_POR_PARTIDA - estado.respuestas.length - sinResponder;

  return faltan > 0 && sinResponder <= PEDIR_CUANDO_QUEDEN ? Math.min(TAMANO_LOTE, faltan) : 0;
}

/**
 * Lo que se le pide al motor. Una respuesta sale de `sinContar` cuando llega el lote que la incluye: si la
 * solicitud se pierde, la siguiente la vuelve a llevar, y así cada respuesta cuenta una sola vez.
 */
export function solicitudParaMotor(estado: EstadoJuego): SolicitudLote {
  return {
    reto: estado.reto,
    nivel: estado.nivel,
    cantidad: cantidadAPedir(estado),
    recientes: estado.sinContar.slice(0, MAXIMO_SIN_CONTAR),
    dominio: estado.dominio,
    evitar: vistosParaMotor(estado),
  };
}

/** Lo ya respondido y lo que espera en cola, en orden: el último es el que el motor no debe repetir justo después. */
export function vistosParaMotor(estado: EstadoJuego): ProblemaVisto[] {
  const respondidos = estado.respuestas.map((r) => r.problema);
  const enCola = sinReserva(estado).slice(estado.feedback === 'ninguno' ? 0 : 1);
  return [...respondidos, ...enCola]
    .slice(-PROBLEMAS_A_EVITAR)
    .map(({ a, operador, b, incognita, otroLado }) => ({ a, operador, b, incognita, otroLado }));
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
