import type { TipoReto } from '../api/contratos';

// Espejo de backend/src/CalculoMental.Domain/Aprendizaje/CatalogoHabilidades.cs y de ReglasBkt.cs, para poder leer el
// dominio guardado sin preguntar al servidor. Si cambia uno, cambia el otro: habilidades.test.ts los compara.

/** Desde aquí el motor da una habilidad por dominada. */
export const UMBRAL_DOMINADA = 0.95;

type Pasos = readonly [string, string, string, string, string];

const CON_RANGO: Pasos = ['poco-sin-llevar', 'poco-llevando', 'exactas', 'dos-numeros-sin-llevar', 'dos-numeros-llevando'];

export const GRUPOS: Record<TipoReto, readonly [string, Pasos]> = {
  AmigosDel10: ['complemento-10', ['facil', 'directo', 'primer-termino', 'como-resta', 'mezcla']],
  Dobles: ['dobles', ['hasta-5', 'hasta-10', 'casi-dobles', 'casi-dobles-al-reves', 'mezcla']],
  PuntosRelampago: ['puntos', ['hasta-5', 'hasta-10', 'dos-grupos', 'faltan-para-10', 'hasta-20']],
  Balanza: ['balanza', ['un-numero', 'hasta-10', 'llegar-a-10', 'uno-mas-uno-menos', 'hasta-20']],
  Duelo: ['duelo', ['puntos', 'dos-cifras', 'suma-y-numero', 'dos-sumas', 'con-restas']],
  Maquina: ['maquina', ['cambia-1-o-2', 'cambia-de-3-a-5', 'que-entro', 'hasta-20', 'mezcla']],
  SumasHasta10: ['suma-10', ['contar-1-o-2', 'contar-hasta-3', 'directa', 'sumando-que-falta', 'mezcla']],
  SumasHasta20: ['suma-20', ['decena-y-unidades', 'al-9', 'al-8-o-9', 'pasar-decena', 'mezcla']],
  RestasHasta10: ['resta-10', ['contar-1-o-2', 'desde-10', 'directa', 'sustraendo-que-falta', 'mezcla']],
  RestasHasta20: ['resta-20', ['quitar-unidades', 'sin-cruzar', 'cruzar-por-poco', 'cruzar-decena', 'mezcla']],
  SumasHasta30: ['suma-30-40', CON_RANGO],
  SumasHasta40: ['suma-30-40', CON_RANGO],
  SumasHasta50: ['suma-50-100', CON_RANGO],
  SumasHasta70: ['suma-50-100', CON_RANGO],
  SumasHasta100: ['suma-50-100', CON_RANGO],
  SumasHasta200: ['suma-200', CON_RANGO],
  SumasHasta500: ['suma-500-1000', CON_RANGO],
  SumasHasta1000: ['suma-500-1000', CON_RANGO],
  RestasHasta30: ['resta-30-40', CON_RANGO],
  RestasHasta40: ['resta-30-40', CON_RANGO],
  RestasHasta50: ['resta-50-100', CON_RANGO],
  RestasHasta70: ['resta-50-100', CON_RANGO],
  RestasHasta100: ['resta-50-100', CON_RANGO],
  RestasHasta200: ['resta-200', CON_RANGO],
  RestasHasta500: ['resta-500-1000', CON_RANGO],
  RestasHasta1000: ['resta-500-1000', CON_RANGO],
};

/** El nombre con el que el motor guarda lo que se practica en un nivel, del 1 al 5. */
export function habilidadDe(reto: TipoReto, nivel: number): string {
  const [grupo, pasos] = GRUPOS[reto];
  return `${grupo}-${pasos[nivel - 1]}`;
}
