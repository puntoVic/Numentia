// La puerta para padres pide escribir con cifras un número dado con palabras: lo hace cualquier adulto y está más
// allá de lo que llega el juego. Evita que el niño entre sin querer; no es una contraseña.

const UNIDADES = ['uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve'];
const DECENAS = ['treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const CENTENAS = [
  'ciento',
  'doscientos',
  'trescientos',
  'cuatrocientos',
  'quinientos',
  'seiscientos',
  'setecientos',
  'ochocientos',
  'novecientos',
];

export interface NumeroEscrito {
  cifras: string;
  palabras: string;
}

/** De 2131 a 9999, sin ceros y con decenas desde 30: así todos se leen igual, «cuatro mil setecientos cincuenta y tres». */
export function numeroParaEntrar(azar: () => number = Math.random): NumeroEscrito {
  const elegir = (desde: number) => desde + Math.floor(azar() * (10 - desde));
  const [millar, centena, decena, unidad] = [elegir(2), elegir(1), elegir(3), elegir(1)] as const;
  return {
    cifras: `${millar}${centena}${decena}${unidad}`,
    palabras: `${UNIDADES[millar - 1]} mil ${CENTENAS[centena - 1]} ${DECENAS[decena - 3]} y ${UNIDADES[unidad - 1]}`,
  };
}
