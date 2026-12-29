import type { OtroLado, Problema } from '../api/contratos';

// Lógica de «Duelo de cantidades» (sin React): qué hay en cada carta, cómo se reparten los puntos y qué se explica
// tras un fallo. Se prueba en duelo.test.ts.

/** Una cuenta, o un número solo si `b` es 0. */
export type Carta = OtroLado;

export type Duelo = readonly [Carta, Carta];

/** Lo que se responde, igual que en el motor: cuál gana, o que valen lo mismo. */
export const IZQUIERDA = 1;
export const DERECHA = 2;
export const IGUALES = 0;

/** Los botones no cambian de sitio: sin esto, un toque de más respondería el ejercicio siguiente. */
export const SIN_TOCAR_MS = 400;

const NIVEL_PUNTOS = 1;
const NIVEL_DECENAS = 2;
const NIVEL_SUMA_Y_NUMERO = 3;
const NIVEL_DOS_SUMAS = 4;

export const seVeConPuntos = ({ nivel }: Problema): boolean => nivel === NIVEL_PUNTOS;

/** Con puntos o con dos números distintos siempre gana uno: no hace falta la tercera opción. */
export const puedenValerLoMismo = ({ nivel }: Problema): boolean => nivel >= NIVEL_SUMA_Y_NUMERO;

export function cartasDe({ a, operador, b, otroLado }: Problema): Duelo {
  if (!otroLado) {
    throw new Error('Un duelo necesita dos cartas.');
  }
  return [{ a, operador, b }, otroLado];
}

export const valor = ({ a, operador, b }: Carta): number => (operador === 'Suma' ? a + b : a - b);

export const textoDe = ({ a, operador, b }: Carta): string => (b === 0 ? `${a}` : `${a} ${operador === 'Suma' ? '+' : '−'} ${b}`);

// ── Los puntos del nivel 1 ──

/** En un círculo de radio 50 centrado en (50, 50). */
export interface Nube {
  radio: number;
  puntos: readonly (readonly [x: number, y: number])[];
}

const RADIO = 5.4;

/**
 * Las dos nubes. La mitad de las veces, los puntos son más grandes donde hay menos: así, donde hay más tinta no
 * es donde hay más puntos. Los mismos números se dibujan siempre igual.
 */
export function nubes([una, otra]: Duelo): readonly [Nube, Nube] {
  const [pocos, muchos] = una.a < otra.a ? [una.a, otra.a] : [otra.a, una.a];
  const conTruco = (una.a + otra.a) % 2 === 0;
  const radio = (cuantos: number) => (conTruco && cuantos === pocos ? RADIO * Math.sqrt(muchos / pocos) : RADIO);
  return [repartir(una.a, radio(una.a), una.a * 31), repartir(otra.a, radio(otra.a), otra.a * 31 + 1)];
}

/** Al azar, sin que se toquen. Si no caben, se prueba otra vez con menos sitio entre ellos. */
export function repartir(cuantos: number, radio: number, semilla: number): Nube {
  const azar = generador(semilla);
  for (let hueco = radio * 0.75; ; hueco *= 0.93) {
    const puntos: [number, number][] = [];
    for (let intento = 0; intento < 900 && puntos.length < cuantos; intento++) {
      const angulo = azar() * 2 * Math.PI;
      const lejos = Math.sqrt(azar()) * (48 - radio);
      const [x, y] = [50 + Math.cos(angulo) * lejos, 50 + Math.sin(angulo) * lejos];
      if (puntos.every(([px, py]) => Math.hypot(px - x, py - y) >= 2 * radio + hueco)) {
        puntos.push([x, y]);
      }
    }
    if (puntos.length === cuantos) {
      return { radio, puntos };
    }
  }
}

/** Números de 0 a 1 que parecen al azar, siempre los mismos para la misma semilla. */
function generador(semilla: number): () => number {
  let s = semilla * 7919 + 13;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
}

// ── Tras un fallo ──

const compara = (x: number, y: number): string => `${x} es ${x > y ? 'más' : 'menos'} que ${y}`;

/** Una frase corta, con lo que había que mirar. Cuánto vale cada una ya se ve en su carta y en su tira. */
export function explicar(problema: Problema): string {
  const [una, otra] = cartasDe(problema);
  const [v1, v2] = [valor(una), valor(otra)];
  const [gana, pierde] = v1 >= v2 ? [una, otra] : [otra, una];

  switch (problema.nivel) {
    case NIVEL_DECENAS: {
      const [mas, menos] = [valor(gana), valor(pierde)];
      const [decenas, menosDecenas] = [Math.floor(mas / 10), Math.floor(menos / 10)];
      return decenas === menosDecenas
        ? `Empatan en decenas: ${compara(mas % 10, menos % 10)}`
        : `${decenas} decenas son más que ${menosDecenas}`;
    }

    case NIVEL_SUMA_Y_NUMERO: {
      const [suma, numero] = una.b === 0 ? [otra, una.a] : [una, otra.a];
      const total = valor(suma);
      return `${textoDe(suma)} son ${total}, ${total === numero ? '¡lo mismo!' : `${total > numero ? 'más' : 'menos'} que ${numero}`}`;
    }

    case NIVEL_DOS_SUMAS: {
      const frase = sinSumar(gana, pierde, v1 === v2);
      if (frase) {
        return frase;
      }
    }
  }

  return v1 === v2 ? `Los dos son ${v1}: valen lo mismo` : compara(v1, v2);
}

/** Con dos sumas, muchas veces se sabe sin calcularlas. */
function sinSumar(gana: Carta, pierde: Carta, iguales: boolean): string | null {
  const [mayor, menor] = ordenados(gana);
  const [otroMayor, otroMenor] = ordenados(pierde);

  if (iguales) {
    return Math.abs(mayor - otroMayor) === 1 ? 'Uno más y uno menos: valen lo mismo' : null;
  }

  const repetido = [gana.a, gana.b].find((n) => n === pierde.a || n === pierde.b);
  if (repetido !== undefined) {
    const elOtro = ({ a, b }: Carta) => (a === repetido ? b : a);
    return `El ${repetido} empata: ${compara(elOtro(gana), elOtro(pierde))}`;
  }

  return mayor > otroMayor && menor > otroMenor ? `${compara(mayor, otroMayor)}, y ${menor} más que ${otroMenor}` : null;
}

const ordenados = ({ a, b }: Carta): [mayor: number, menor: number] => (a > b ? [a, b] : [b, a]);

/** Cada casilla de una tira: del primer número, del segundo, lo que se quitó o nada. */
export type Casilla = 'primero' | 'segundo' | 'quitado' | 'vacia';

export interface Tira {
  /** La cuenta con su resultado: «8 + 5 = 13». */
  cuenta: string;
  /** Veinte unidades; en el nivel de las decenas, diez casillas de diez. */
  casillas: readonly { tipo: Casilla; /** Lo que tiene de más que la otra carta. */ sobra: boolean; /** Cuánto se pinta, de 0 a 1. */ lleno: number }[];
}

/** Las dos cartas a la misma escala, para ver de un vistazo cuál es más larga y por cuánto. */
export function tiras(problema: Problema): readonly [Tira, Tira] {
  const [una, otra] = cartasDe(problema);
  return [tira(una, otra, problema.nivel), tira(otra, una, problema.nivel)];
}

function tira(carta: Carta, rival: Carta, nivel: number): Tira {
  const total = valor(carta);

  if (nivel === NIVEL_DECENAS) {
    const casillas = Array.from({ length: 10 }, (_, i) => {
      const lleno = Math.min(1, Math.max(0, total / 10 - i));
      return { tipo: lleno > 0 ? ('primero' as const) : ('vacia' as const), sobra: false, lleno };
    });
    return { cuenta: `${total}`, casillas };
  }

  const { a, operador, b } = nivel === NIVEL_DOS_SUMAS ? conElRepetidoDelante(carta, rival) : carta;
  const primero = operador === 'Resta' ? total : a;
  const casillas = Array.from({ length: 20 }, (_, i) => {
    const tipo: Casilla = i < total ? (i < primero ? 'primero' : 'segundo') : operador === 'Resta' && i < a ? 'quitado' : 'vacia';
    return { tipo, sobra: i < total && i >= valor(rival), lleno: i < total ? 1 : 0 };
  });
  return { cuenta: b === 0 ? `${total}` : `${textoDe({ a, operador, b })} = ${total}`, casillas };
}

/** 7 + 8 frente a 8 + 6 se dibuja como 8 + 7: así se ve que hasta el 8 van empatadas. */
function conElRepetidoDelante(carta: Carta, rival: Carta): Carta {
  const esta = (n: number) => n === rival.a || n === rival.b;
  return !esta(carta.a) && esta(carta.b) ? { a: carta.b, operador: 'Suma', b: carta.a } : carta;
}
