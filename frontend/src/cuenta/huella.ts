import type { Progreso } from '../api/cuenta';

/** Lo que el niño toca sin jugar: qué rango abrió o cómo dejó los planetas. */
const SIN_JUGAR = /^(rango:|fugaz:config$)/;

/** Qué pegatinas ha mirado en el álbum. Va dentro de las recompensas. */
const VISTAS = /"vistas":\[[^\]]*\]/;

/**
 * Para saber si ha jugado desde la última vez sin guardar otra copia de todo. No cuenta lo que se cambia sin jugar: si no, bastaría
 * con mirar el álbum en una tablet para que preguntara con cuál quedarse.
 */
export function huellaDe({ dibujo, datos }: Progreso): string {
  const jugado = Object.keys(datos)
    .filter((clave) => !SIN_JUGAR.test(clave))
    .sort()
    .map((clave) => [clave, clave === 'recompensas' ? datos[clave]!.replace(VISTAS, '') : datos[clave]]);
  return resumir(JSON.stringify([dibujo, jugado]));
}

/** Solo distingue un texto de otro, y no protege nada: de eso se encarga el servidor. `crypto.subtle` obligaría a esperar. */
function resumir(texto: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < texto.length; i++) {
    const letra = texto.charCodeAt(i);
    a = Math.imul(a ^ letra, 2654435761);
    b = Math.imul(b ^ letra, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return `${texto.length.toString(36)}-${(a >>> 0).toString(36)}-${(b >>> 0).toString(36)}`;
}
