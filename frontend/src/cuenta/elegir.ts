import { type NinoDeLaCuenta, quitarNino as quitarDeLaCuenta, tieneEstado, traerNino, verNinos } from '../api/cuenta';
import { apartandoLoDeAntes, esApartado, nadaGuardado, recuperar } from '../progreso/copiaLocal';
import { type Apartado, borrarNino, leerNinos, type Nino, ponerNino, sacarTodo } from '../progreso/ninosLocal';
import { conexionLista, empezarConexion, type Enlace, enlaceDe, enlazar, guardarConexion, leerConexion, loQueSeSabiaDe, soltar } from './conexionLocal';
import { huellaDe } from './huella';
import { dibujoPara } from './sincronizar';

// Lo que decide un adulto: al entrar en un dispositivo que ya tenía partidas, y cuando un niño ha jugado en dos sitios sin
// conexión. Lo que no se elige se aparta durante siete días, como al recuperar una copia.

export type Eleccion = 'aqui' | 'cuenta';

/** Lo de un niño en la cuenta, como quedaría aquí. */
export interface EnLaCuenta {
  cuenta: string;
  version: number;
  guardadoEn: string;
  /** Nulo si lo han quitado. */
  nino: Apartado | null;
}

/** Con la llave recién conseguida. Da `true` si hay partidas en los dos sitios: hasta que se elija, ni se guarda ni se trae. */
export async function conectar(llave: string, correo?: string): Promise<boolean> {
  const hayEnLaCuenta = (await verNinos(llave)).some((n) => !n.quitado);
  // Al volver a la misma cuenta se sigue donde estaba.
  const seguia = loQueSeSabiaDe(llave);
  const porElegir = seguia ? seguia.porElegir === true : hayEnLaCuenta && !nadaGuardado();
  if (!empezarConexion({ llave, ...(correo && { correo }), ninos: seguia?.ninos ?? [], ...(porElegir && { porElegir }) })) {
    throw new Error('No queda sitio en este dispositivo.');
  }
  return porElegir;
}

// ── Al entrar: todo lo de un sitio o todo lo del otro ──

/** Para enseñarlo al lado de lo de aquí, y para elegir después justo lo que se ha visto. */
export async function verLoDeLaCuenta(): Promise<EnLaCuenta[]> {
  const llave = leerConexion()!.llave;
  const todos: EnLaCuenta[] = [];
  for (const { id, quitado } of await verNinos(llave)) {
    const hay = quitado ? null : await traerNino(llave, id);
    const uno = hay && comoAqui(hay, todos.length + 1, todos.flatMap(({ nino }) => nino ?? []));
    if (uno?.nino) {
      todos.push(uno);
    }
  }
  return todos;
}

/** Da `false` si no cabe o si la cuenta se ha quedado vacía mientras tanto, y entonces no cambia nada. */
export async function elegirTodo(eleccion: Eleccion, enLaCuenta: readonly EnLaCuenta[]): Promise<boolean> {
  const { llave } = leerConexion()!;
  const ninos = enLaCuenta.flatMap(({ nino }) => nino ?? []);

  if (eleccion === 'cuenta') {
    const hecha = enLaCuenta.map((n) => n.guardadoEn).sort().pop();
    return hecha !== undefined && recuperar({ hecha, ninos }) && yaEstaElegido(llave, enLaCuenta.flatMap((n) => enlaceCon(n) ?? []));
  }

  if (ninos.length > 0 && !apartandoLoDeAntes(ninos, () => {})) {
    return false;
  }
  for (const { cuenta, version } of enLaCuenta) {
    await quitarDeLaCuenta(llave, cuenta, version).catch((error: unknown) => {
      if (!tieneEstado(error, 409)) {
        throw error;
      }
      // Alguien acaba de jugar en otro dispositivo: eso no lo ha visto quien elige. No se borra, y llegará aquí como uno más.
    });
  }
  return yaEstaElegido(llave, []);
}

function yaEstaElegido(llave: string, ninos: Enlace[]): boolean {
  const { porElegir: _, ...conexion } = leerConexion() ?? { llave: '' };
  return conexion.llave === llave && guardarConexion({ ...conexion, ninos });
}

// ── Un niño que ha jugado en dos sitios ──

/** Nulo si ya no hay nada que elegir. */
export async function verChoque(id: number): Promise<EnLaCuenta | null> {
  const conexion = conexionLista();
  const enlace = enlaceDe(id);
  if (!conexion || !enlace?.choque) {
    return null;
  }
  const hay = await traerNino(conexion.llave, enlace.cuenta);
  if (!hay) {
    // La cuenta ya no lo tiene y no hay con qué comparar: se guarda lo de aquí como si fuera nuevo.
    return { cuenta: enlace.cuenta, version: 0, guardadoEn: '', nino: null };
  }
  const comoQuedaria = comoAqui(hay, id, leerNinos().filter((n) => n.id !== id));
  if (hay.progreso && !comoQuedaria.nino) {
    throw new Error('Lo guardó una versión más nueva.'); // No es que lo hayan borrado: no se puede ofrecer borrarlo también aquí.
  }
  return comoQuedaria;
}

/** Da `false` si no se puede, y entonces no cambia nada. Lo que se quede aquí se guarda en la cuenta la próxima vez. */
export function resolverChoque(id: number, eleccion: Eleccion, enLaCuenta: EnLaCuenta): boolean {
  const llave = conexionLista()?.llave;
  if (!llave) {
    return false;
  }
  const { cuenta, version, nino } = enLaCuenta;
  const aqui = sacarTodo();

  if (eleccion === 'aqui') {
    const loOtro = nino && aqui.map((n) => (n.id === id ? nino : n));
    // Sin huella, lo de aquí está por guardar; y parte de la versión que el adulto acaba de ver.
    return (!loOtro || apartandoLoDeAntes(loOtro, () => {})) && enlazar(llave, { id, cuenta, version, huella: '' });
  }

  if (nino) {
    return apartandoLoDeAntes(aqui, () => ponerNino(nino)) && enlazar(llave, enlaceCon(enLaCuenta)!);
  }
  return apartandoLoDeAntes(aqui, () => borrarNino(id)) && soltar(llave, id);
}

function comoAqui({ id: cuenta, version, guardadoEn, progreso }: NinoDeLaCuenta, id: number, otros: readonly Nino[]): EnLaCuenta {
  const dibujo = progreso && dibujoPara(progreso.dibujo, otros);
  const nino = dibujo && { id, dibujo, datos: progreso.datos };
  return { cuenta, version, guardadoEn, nino: nino && esApartado(nino) ? nino : null };
}

const enlaceCon = ({ cuenta, version, nino }: EnLaCuenta): Enlace | null => nino && { id: nino.id, cuenta, version, huella: huellaDe(nino) };
