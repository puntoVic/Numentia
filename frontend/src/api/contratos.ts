// Espejo de backend/src/CalculoMental.Motor/Contratos.cs. Si cambia uno, cambia el otro.

/** Hasta qué número llegan las sumas y las restas. */
export const RANGOS = [10, 20, 30, 40, 50, 70, 100, 200, 500, 1000] as const;

export type Rango = (typeof RANGOS)[number];

export type TipoReto =
  | 'AmigosDel10'
  | 'Dobles'
  | `SumasHasta${Rango}`
  | `RestasHasta${Rango}`;

export type Operador = 'Suma' | 'Resta';

export type Incognita = 'Resultado' | 'PrimerTermino' | 'SegundoTermino';

export type CambioNivel = 'SeMantiene' | 'Sube' | 'Baja';

export interface Problema {
  a: number;
  operador: Operador;
  b: number;
  resultado: number;
  incognita: Incognita;
  nivel: number;
  enunciado: string;
  respuestaCorrecta: number;
}

export interface ResultadoReciente {
  nivel: number;
  correcto: boolean;
  tiempoMs: number;
}

export interface SolicitudLote {
  reto: TipoReto;
  nivel: number;
  cantidad: number;
  recientes: ResultadoReciente[];
  /** Problemas vistos o en cola: el motor no los repite en el siguiente lote. */
  evitar: ProblemaVisto[];
}

export type ProblemaVisto = Pick<Problema, 'a' | 'operador' | 'b' | 'incognita'>;

export interface RespuestaLote {
  nivel: number;
  cambio: CambioNivel;
  problemas: Problema[];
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
