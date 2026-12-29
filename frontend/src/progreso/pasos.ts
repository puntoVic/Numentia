import type { TipoReto } from '../api/contratos';
import { ejemploDe, juegoDe, JUEGOS, numeroMayor } from './retos';

// Cada nivel de cada reto, contado para un adulto: cómo se llama, cómo se resuelve y a qué jugar en casa.

export interface Paso {
  ejemplo: string;
  nombre: string;
  /** Cómo se resuelve. */
  truco: string;
  /** Cinco minutos sin pantalla para practicar justo eso. */
  casa: string;
}

type Idea = Pick<Paso, 'truco' | 'casa'>;

const IDEAS = {
  diez: {
    truco: 'Saberse de memoria las parejas que suman 10. Con ellas se hace casi todo lo demás.',
    casa: 'Pongan 10 frijoles en la mesa. Tapa unos con la mano: «Veo 7, ¿cuántos escondí?». Luego le toca esconder.',
  },
  dobles: {
    truco: 'Los dobles se aprenden pronto y sirven de apoyo: 6 + 7 es 6 + 6 y uno más.',
    casa: 'Jueguen al espejo: enseña unos dedos y que ponga los mismos. ¿Cuántos hay en total? Después, que ponga uno más que tú.',
  },
  adelante: {
    truco: 'Empezar por el número grande y seguir desde ahí. Para 6 + 2: seis… siete, ocho.',
    casa: 'En la escalera, subiendo: «Estamos en el 6. Si subo 2, ¿en cuál estaré?». Suban y lo comprueban.',
  },
  atras: {
    truco: 'Contar hacia atrás desde el número grande. Para 7 − 2: siete… seis, cinco.',
    casa: 'En la escalera, bajando: «Estamos en el 7. Si bajo 2, ¿en cuál estaré?». Bajen y lo comprueban.',
  },
  falta: {
    truco: 'Pensar cuánto falta: de 4 a 9 van 5. Sirve igual para 4 + ? = 9 que para 9 − 4.',
    casa: 'Pon 9 fichas y tapa unas con la mano: «Hay 9 y ves 4. ¿Cuántas escondí?». Luego le toca esconder.',
  },
  diezYUnos: {
    truco: 'Ver el 10 dentro del número: 14 es 10 y 4. Así salen solas 10 + 4 y 14 − 4.',
    casa: 'Con monedas de 10 y de 1: «Dame 14». Después, quítale las de 1: «¿Cuánto te queda?».',
  },
  pasar10: {
    truco: 'Partir un número para llegar a 10: en 8 + 5, el 8 toma 2 del 5. Son 10 y 3 más.',
    casa: 'Dibuja 10 cuadros en un papel, en dos filas de 5. Pon 8 fichas dentro y 5 fuera: «¿Cuántas faltan para llenarlo? ¿Cuántas quedan fuera?».',
  },
  sinBajar10: {
    truco: 'Quitar solo de lo que pasa de 10: en 15 − 3, el 10 no se toca. De 5 quedan 2, así que son 12.',
    casa: 'Pon 15 fichas: 10 en fila y 5 aparte. «Dame 3 de las de aparte. ¿Cuántas quedan en total?».',
  },
  bajar10: {
    truco: 'Restar en dos saltos: en 13 − 5, primero 3 para llegar a 10 y luego 2 más.',
    casa: 'Pon 13 fichas: 10 en fila y 3 aparte. «Dame 5». Fíjate si toma primero las de aparte; si no, enséñaselo tú.',
  },
  vistazo: {
    truco: 'Ver cuántos hay sin contar de uno en uno: 5 y 2 son 7.',
    casa: 'Tiren dos dados y digan cuántos puntos hay sin tocarlos. Gana el que lo diga bien, no el más rápido.',
  },
  igual: {
    truco: 'El signo «=» quiere decir «lo mismo en los dos lados», no «aquí va el resultado».',
    casa: 'Hagan dos montones: 8 y 5 fichas aquí, 10 y algunas allá. «¿Cuántas pongo para que tengamos lo mismo?».',
  },
  aOjo: {
    truco: 'Comparar a ojo, sin contar. Quien lo ve bien nota enseguida cuándo un resultado no puede ser.',
    casa: 'Agarren cada uno un puñado de frijoles y échenlos a la mesa. Antes de contar: «¿Quién tiene más?». Después lo comprueban.',
  },
  decenas: {
    truco: 'Mirar primero las decenas: 62 es más que 47, porque 6 decenas son más que 4. Si empatan, deciden las unidades.',
    casa: 'Escriban del 1 al 9 en papelitos. Cada uno voltea dos y forma un número con ellos: «¿Quién tiene el mayor?».',
  },
  alcanza: {
    truco: 'Calcular lo justo: para saber si 8 + 5 pasa de 11, basta ver que al 8 le faltan 3 y le suman 5.',
    casa: 'En la tienda: «Tenemos 11 pesos. Uno cuesta 8 y otro 5. ¿Nos alcanza?». Que te cuente cómo lo supo.',
  },
  comparar: {
    truco: 'No siempre hay que calcular: en 8 + 6 y 7 + 8, el 8 está en las dos, así que basta comparar 6 y 7.',
    casa: 'Con una baraja, cada uno voltea dos cartas y las suma. Se las lleva quien tenga más. Pregúntale cómo lo supo.',
  },
  regla: {
    truco: 'Comparar lo que entra con lo que sale: de 6 a 8 hay 2 más, y de 1 a 3 también. Entonces, suma 2.',
    casa: 'Uno hace de máquina y piensa una regla, como «suma 2». El otro le dice números, oye lo que sale y la adivina. Luego se cambian.',
  },
  deshacer: {
    truco: 'Volver hacia atrás: si la máquina suma 3 y salió 8, entró 8 − 3.',
    casa: 'Uno piensa un número y dice solo el final: «Le sumé 3 y salió 8. ¿Cuál era?». El otro lo averigua. Luego se cambian.',
  },
} satisfies Record<string, Idea>;

type Nivel = readonly [nombre: string, idea: keyof typeof IDEAS];

const NIVELES: Partial<Record<TipoReto, readonly [Nivel, Nivel, Nivel, Nivel, Nivel]>> = {
  AmigosDel10: [
    ['Las parejas fáciles', 'diez'],
    ['Todas las parejas de 10', 'diez'],
    ['El hueco, en cualquier sitio', 'diez'],
    ['Quitarle a 10', 'diez'],
    ['Todo mezclado', 'diez'],
  ],
  Dobles: [
    ['Dobles hasta 5 + 5', 'dobles'],
    ['Dobles hasta 10 + 10', 'dobles'],
    ['Casi dobles', 'dobles'],
    ['Casi dobles, en cualquier orden', 'dobles'],
    ['Todo mezclado', 'dobles'],
  ],
  SumasHasta10: [
    ['Sumar 1 o 2', 'adelante'],
    ['Sumar hasta 3', 'adelante'],
    ['Cualquier suma hasta 10', 'adelante'],
    ['El número que falta', 'falta'],
    ['Todo mezclado', 'falta'],
  ],
  SumasHasta20: [
    ['Diez y unos más', 'diezYUnos'],
    ['Sumarle a 9', 'pasar10'],
    ['Sumarle a 8 o a 9', 'pasar10'],
    ['Pasar de 10 con cualquier número', 'pasar10'],
    ['Todo mezclado', 'pasar10'],
  ],
  RestasHasta10: [
    ['Quitar 1 o 2', 'atras'],
    ['Quitarle a 10', 'diez'],
    ['Cualquier resta hasta 10', 'falta'],
    ['Cuánto se quitó', 'falta'],
    ['Todo mezclado', 'falta'],
  ],
  RestasHasta20: [
    ['Quitar lo que pasa de 10', 'diezYUnos'],
    ['Quitar sin bajar de 10', 'sinBajar10'],
    ['Bajar de 10 por poco', 'bajar10'],
    ['Bajar de 10 con cualquier número', 'bajar10'],
    ['Todo mezclado', 'bajar10'],
  ],
  PuntosRelampago: [
    ['Hasta 5, de un vistazo', 'vistazo'],
    ['Hasta 10, apoyándose en el 5', 'vistazo'],
    ['Dos grupos juntos', 'vistazo'],
    ['Cuántos faltan para 10', 'diez'],
    ['Hasta 20', 'vistazo'],
  ],
  Balanza: [
    ['Un número y una suma', 'igual'],
    ['Dos sumas que valen igual', 'igual'],
    ['Llegar a 10', 'igual'],
    ['Uno más y uno menos', 'igual'],
    ['Todo mezclado', 'igual'],
  ],
  Duelo: [
    ['Dónde hay más puntos', 'aOjo'],
    ['Dos números hasta 100', 'decenas'],
    ['Una suma y un número', 'alcanza'],
    ['Dos sumas', 'comparar'],
    ['Con restas', 'comparar'],
  ],
  Maquina: [
    ['Suma o quita 1 o 2', 'regla'],
    ['Suma o quita de 3 a 5', 'regla'],
    ['Qué número entró', 'deshacer'],
    ['Hasta 20', 'regla'],
    ['Todo mezclado, y el doble', 'regla'],
  ],
};

/** En el juego son dibujos o cartas: aquí, tal como se dicen. */
const EJEMPLOS_LEIDOS: Partial<Record<TipoReto, readonly string[]>> = {
  PuntosRelampago: ['3 y 2', '5 y 2', '4 y 4', '7 de 10', '10 y 4'],
  Duelo: ['8 o 14', '47 o 62', '8 + 5 u 11', '8 + 6 o 7 + 8', '15 − 7 o 4 + 5'],
};

export function pasoDe(reto: TipoReto, nivel: number): Paso {
  const fijo = NIVELES[reto]?.[nivel - 1];
  if (!fijo) {
    return pasoConRango(reto, nivel);
  }
  const [nombre, idea] = fijo;
  const { truco, casa } = IDEAS[idea];
  const ejemplo = EJEMPLOS_LEIDOS[reto]?.[nivel - 1] ?? ejemploDe(reto, nivel);
  return { ejemplo, nombre: juntas(nombre), truco: juntas(truco), casa: juntas(casa) };
}

/** Desde 30, los textos se escriben con los números del ejemplo: lo que se explica es la cuenta que se ve. */
function pasoConRango(reto: TipoReto, nivel: number): Paso {
  const suma = juegoDe(reto) === 'SumasHasta';
  const ejemplo = ejemploDe(reto, nivel);
  const [a, b] = ejemplo.split(suma ? ' + ' : ' − ').map(Number) as [number, number];
  const decena = numeroMayor(reto) <= 100;
  const redondo = decena ? 10 : 100;

  const nombre = [
    suma ? `Sin pasar de ${decena ? 'decena' : 'centena'}` : `Sin bajar de ${decena ? 'decena' : 'centena'}`,
    suma ? `Pasando de ${decena ? 'decena' : 'centena'}` : `Bajando de ${decena ? 'decena' : 'centena'}`,
    `${suma ? 'Sumar' : 'Quitar'} ${b % 100 === 0 ? 'centenas' : 'decenas'} enteras`,
    'Dos números grandes, sin llevar',
    'Dos números grandes, llevando',
  ][nivel - 1]!;

  return {
    ejemplo,
    nombre,
    truco: juntas(trucoConRango(nivel, a, b, suma, redondo)),
    casa: suma
      ? `En la tienda, con dos precios: «Uno cuesta ${a} y otro ${b}. ¿Cuánto es todo?». Que te cuente cómo lo hizo.`
      : `En la tienda: «Tenemos ${a} y esto cuesta ${b}. ¿Cuánto nos queda?». Que te cuente cómo lo hizo.`,
  };
}

function trucoConRango(nivel: number, a: number, b: number, suma: boolean, redondo: number): string {
  const [signo, mas] = suma ? ['+', 'más'] : ['−', 'menos'];
  const total = suma ? a + b : a - b;

  if (nivel === 1) {
    return `Cambia solo una parte: en ${a} ${signo} ${b}, el ${Math.floor(a / redondo) * redondo} se queda igual.`;
  }

  if (nivel === 2) {
    const meta = suma ? Math.ceil(a / redondo) * redondo : Math.floor(a / redondo) * redondo;
    const salto = Math.abs(meta - a);
    return `En dos saltos: en ${a} ${signo} ${b}, primero ${salto} para llegar a ${meta} y luego ${b - salto} más.`;
  }

  if (nivel === 3) {
    const paso = b % 100 === 0 ? 100 : 10;
    const serie = Array.from({ length: b / paso + 1 }, (_, i) => (suma ? a + i * paso : a - i * paso));
    return `Contar de ${paso === 10 ? 'diez en diez' : 'cien en cien'}: ${serie.join(', ')}.`;
  }

  const grande = Math.floor(b / redondo) * redondo || Math.floor(b / 10) * 10;
  const medio = suma ? a + grande : a - grande;
  return `Por partes, empezando por lo grande: ${a} ${signo} ${grande} son ${medio}, y ${b - grande} ${mas}, ${total}.`;
}

/** «Sumas hasta 50». */
export const tituloDe = (reto: TipoReto): string => JUEGOS[juegoDe(reto)].titulo.replace('…', String(numeroMayor(reto)));

/** Qué practica el juego entero. */
export function queEntrena(reto: TipoReto): string {
  switch (juegoDe(reto)) {
    case 'AmigosDel10':
      return 'Las parejas que suman 10.';
    case 'Dobles':
      return 'Sumar dos números iguales, o que se llevan uno.';
    case 'PuntosRelampago':
      return 'Ver cuántos hay sin contarlos.';
    case 'Balanza':
      return 'Que «=» quiere decir «lo mismo en los dos lados».';
    case 'Duelo':
      return 'Saber cuál vale más, sin calcular de más.';
    case 'Maquina':
      return 'Descubrir qué cambia siempre igual.';
    case 'SumasHasta':
      return sumarORestar(reto, ['Sumar sin pasar de 10.', 'Sumar pasando por el 10.', 'Sumar números grandes por partes.']);
    case 'RestasHasta':
      return sumarORestar(reto, ['Quitar sin pasar de 10.', 'Quitar bajando de 10.', 'Restar números grandes por partes.']);
  }
}

const sumarORestar = (reto: TipoReto, [diez, veinte, mas]: readonly [string, string, string]): string =>
  ({ 10: diez, 20: veinte })[numeroMayor(reto)] ?? mas;

/** «8 + 5» no se parte al final de una línea. */
const juntas = (texto: string): string => texto.replace(/([\d?]) ([+−=]) (?=[\d?])/g, '$1\u00a0$2\u00a0');
