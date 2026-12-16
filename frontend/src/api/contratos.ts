// Espejo de backend/src/CalculoMental.Motor/Contratos.cs. Si cambia uno, cambia el otro.

export type TipoReto =
  | 'AmigosDel10'
  | 'Dobles'
  | 'SumasHasta10'
  | 'SumasHasta20'
  | 'RestasHasta10'
  | 'RestasHasta20';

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
