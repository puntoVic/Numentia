// Espejo de backend/src/CalculoMental.Motor/Contratos.cs. Si cambia uno, cambia el otro.

/** Hasta qué número llegan las sumas y las restas. */
export const RANGOS = [10, 20, 30, 40, 50, 70, 100, 200, 500, 1000] as const;

export type Rango = (typeof RANGOS)[number];

export type TipoReto =
  | 'AmigosDel10'
  | 'Dobles'
  | `SumasHasta${Rango}`
  | `RestasHasta${Rango}`
  | 'PuntosRelampago'
  | 'Balanza'
  | 'Duelo'
  | 'Maquina';

export type Operador = 'Suma' | 'Resta';

/** `Signo` pregunta cuál de los dos lados vale más: 1, el primero; 2, el segundo; 0, valen lo mismo. */
export type Incognita = 'Resultado' | 'PrimerTermino' | 'SegundoTermino' | 'Signo';

export type CambioNivel = 'SeMantiene' | 'Sube' | 'Baja';

/** Cuánto dibujo acompaña a un problema antes de responder. Se retira según crece el dominio. */
export type NivelApoyo = 'Completo' | 'Semitransparente' | 'Abstracto';

/** Cuánto domina el niño una habilidad. Lo calcula el motor; la tablet solo lo guarda y lo devuelve. */
export interface DominioHabilidad {
  habilidad: string;
  /** De 0 a 1. */
  probabilidad: number;
  respuestas: number;
  practicadaEn: string;
}

/** La cuenta que se ve en lugar del resultado: en 8 + 5 = 10 + ?, la de 8 y 5. En un duelo, la segunda carta. */
export interface OtroLado {
  a: number;
  operador: Operador;
  b: number;
}

export interface Problema {
  a: number;
  operador: Operador;
  b: number;
  resultado: number;
  incognita: Incognita;
  nivel: number;
  enunciado: string;
  respuestaCorrecta: number;
  /** Solo en «La balanza» y en «Duelo de cantidades». */
  otroLado?: OtroLado;
}

export interface ResultadoReciente {
  nivel: number;
  correcto: boolean;
  tiempoMs: number;
  /** Cuándo respondió: puede esperar días en la tablet. Falta en lo que guardaron las versiones anteriores. */
  respondidoEn?: string;
}

export interface SolicitudLote {
  reto: TipoReto;
  /** Nulo la primera vez que juega a este reto: el motor elige por dónde empezar. */
  nivel: number | null;
  cantidad: number;
  /** Respuestas que `dominio` todavía no incluye. */
  recientes: ResultadoReciente[];
  dominio: DominioHabilidad[];
  /** Problemas vistos o en cola: el motor no los repite en el siguiente lote. */
  evitar: ProblemaVisto[];
}

export type ProblemaVisto = Pick<Problema, 'a' | 'operador' | 'b' | 'incognita' | 'otroLado'>;

export interface RespuestaLote {
  nivel: number;
  cambio: CambioNivel;
  problemas: Problema[];
  apoyo: NivelApoyo;
  /** Solo las habilidades que han cambiado. */
  dominio: DominioHabilidad[];
}

// ── Misión de hoy ──

export interface RetoJugado {
  reto: TipoReto;
  /** Respuestas de ese reto que `dominio` todavía no incluye. */
  recientes: ResultadoReciente[];
}

/** El motor solo lee el progreso para elegir: nada de lo que se manda queda contado. */
export interface SolicitudMision {
  retos: RetoJugado[];
  dominio: DominioHabilidad[];
}

export interface EjercicioMision {
  reto: TipoReto;
  apoyo: NivelApoyo;
  problema: Problema;
}

/** Todos los ejercicios, en el orden en que se juegan. */
export interface Mision {
  ejercicios: EjercicioMision[];
}

// ── Números fugaces ──

export interface SolicitudPartidaFugaz {
  cantidad: number;
  rondas: number;
}

/** Una ronda: los números que aparecen uno tras otro y su suma (para corregir sin ir a la red). */
export interface SerieFugaz {
  numeros: number[];
  suma: number;
}

export interface PartidaFugaz {
  rondas: SerieFugaz[];
}
