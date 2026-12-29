import { type Rango, RANGOS, type TipoReto } from '../api/contratos';

/** Los juegos con rango: al entrar se elige hasta qué número. Cada rango es un reto distinto para el motor. */
export type JuegoConRango = 'SumasHasta' | 'RestasHasta';

export type Juego = 'AmigosDel10' | 'Dobles' | 'PuntosRelampago' | 'Balanza' | 'Duelo' | 'Maquina' | JuegoConRango;

export interface InfoJuego {
  titulo: string;
  /** Qué hay que hacer, en pocas palabras: el título solo no siempre lo dice. */
  frase: string;
  /** Con contraste ≥ 3:1 sobre blanco, para poder usarlo también en texto grande. */
  color: string;
}

export const JUEGOS: Record<Juego, InfoJuego> = {
  AmigosDel10: { titulo: 'Completa 10', frase: '¿Cuánto falta para llegar a 10?', color: '#E0601B' },
  Dobles: { titulo: 'Dobles y casi dobles', frase: 'Suma dos números iguales o vecinos', color: '#6A4CF0' },
  SumasHasta: { titulo: 'Sumas hasta …', frase: 'Elige el número y suma', color: '#138A55' },
  RestasHasta: { titulo: 'Restas hasta …', frase: 'Elige el número y resta', color: '#D42F66' },
  PuntosRelampago: { titulo: 'Puntos relámpago', frase: '¿Cuántos había?', color: '#1273D4' },
  Balanza: { titulo: 'La balanza', frase: 'Que los dos lados pesen igual', color: '#96600A' },
  Duelo: { titulo: 'Duelo de cantidades', frase: 'Toca el que vale más', color: '#A32FA8' },
  Maquina: { titulo: 'La máquina misteriosa', frase: 'Descubre qué hace', color: '#4F5D75' },
};

export const JUEGO_FUGAZ: InfoJuego = {
  titulo: 'Números fugaces',
  frase: 'Súmalos antes de que se apaguen',
  color: '#0A7C8C',
};

/** No es un juego más: mezcla ejercicios de los otros. */
export const MISION: InfoJuego = {
  titulo: 'Misión de hoy',
  frase: '10 ejercicios de todo un poco',
  color: '#2563C9',
};

export function juegoDe(reto: TipoReto): Juego {
  switch (reto) {
    case 'AmigosDel10':
    case 'Dobles':
    case 'PuntosRelampago':
    case 'Balanza':
    case 'Duelo':
    case 'Maquina':
      return reto;
    default:
      return reto.startsWith('Sumas') ? 'SumasHasta' : 'RestasHasta';
  }
}

export const retoCon = (juego: JuegoConRango, rango: Rango): TipoReto => `${juego}${rango}`;

/** Todos los retos que conoce el motor. */
export const RETOS: readonly TipoReto[] = [
  'AmigosDel10',
  'Dobles',
  ...RANGOS.map((rango) => retoCon('SumasHasta', rango)),
  ...RANGOS.map((rango) => retoCon('RestasHasta', rango)),
  'PuntosRelampago',
  'Balanza',
  'Duelo',
  'Maquina',
];

/** Hasta qué número llega el reto. Los que no tienen rango no pasan de 20, salvo el duelo, que no se teclea. */
export function numeroMayor(reto: TipoReto): number {
  const juego = juegoDe(reto);
  return juego === 'SumasHasta' || juego === 'RestasHasta' ? Number(reto.slice(juego.length)) : 20;
}

/** Cuántas cifras se pueden teclear: las del número más grande del reto. */
export const cifrasMaximas = (reto: TipoReto): number => String(numeroMayor(reto)).length;

/** Un ejemplo de cada nivel, del 1 al 5: el mismo tipo de problema que genera el motor en ese nivel. */
type Ejemplos = readonly [string, string, string, string, string];

const EJEMPLOS: Partial<Record<TipoReto, Ejemplos>> = {
  AmigosDel10: ['8 + ? = 10', '7 + ? = 10', '? + 3 = 10', '10 − 3', '10 − ? = 7'],
  Dobles: ['4 + 4', '8 + 8', '6 + 7', '7 + 6', '6 + ? = 12'],
  SumasHasta10: ['6 + 2', '5 + 3', '4 + 5', '4 + ? = 9', '? + 5 = 9'],
  SumasHasta20: ['10 + 4', '9 + 6', '8 + 5', '7 + 6', '5 + ? = 13'],
  RestasHasta10: ['7 − 2', '10 − 4', '9 − 5', '9 − ? = 4', '? − 5 = 4'],
  RestasHasta20: ['14 − 4', '15 − 3', '13 − 4', '14 − 6', '13 − ? = 7'],
  Balanza: ['7 = 5 + ?', '4 + 3 = 5 + ?', '8 + 5 = 10 + ?', '9 + 6 = ? + 7', '? + 5 = 9 + 4'],
  Duelo: ['8 ? 14', '47 ? 62', '8 + 5 ? 11', '8 + 6 ? 7 + 8', '15 − 7 ? 4 + 5'],
  Maquina: ['3 → 5', '8 → 4', '? → 7', '8 → 13', '6 → 12'],
};

type Pareja = readonly [number, number];

/** Desde 30, la misma pareja da la suma (67 + 25) y su resta (92 − 25). */
const PAREJAS: Partial<Record<number, readonly [Pareja, Pareja, Pareja, Pareja, Pareja]>> = {
  30: [[12, 5], [17, 5], [12, 10], [12, 15], [17, 8]],
  40: [[22, 5], [27, 5], [12, 20], [22, 15], [17, 15]],
  50: [[32, 5], [37, 5], [22, 20], [22, 25], [17, 25]],
  70: [[42, 5], [47, 5], [42, 20], [42, 25], [37, 25]],
  100: [[62, 5], [67, 5], [62, 20], [62, 25], [67, 25]],
  200: [[120, 50], [80, 50], [124, 30], [124, 35], [127, 35]],
  500: [[320, 50], [370, 50], [220, 200], [224, 135], [267, 158]],
  1000: [[620, 50], [670, 50], [620, 200], [624, 135], [667, 258]],
};

/** Lo que el niño se va a encontrar en su nivel actual. «Puntos relámpago» no se escribe: se dibuja, y el primer nivel del duelo también. */
export function ejemploDe(reto: TipoReto, nivel: number): string {
  const indice = Math.min(Math.max(nivel, 1), 5) - 1;
  const pareja = PAREJAS[numeroMayor(reto)]?.[indice];
  if (pareja) {
    const [a, b] = pareja;
    return juegoDe(reto) === 'SumasHasta' ? `${a} + ${b}` : `${a + b} − ${b}`;
  }
  return EJEMPLOS[reto]?.[indice] ?? '';
}
