import { guardarNino, type NinoDeLaCuenta, tieneEstado, traerNino, verNinos } from '../api/cuenta';
import { ErrorApi } from '../api/cliente';
import { esApartado } from '../progreso/copiaLocal';
import {
  type Apartado,
  borrarNino,
  type Dibujo,
  DIBUJOS,
  leerNinos,
  leerQuitados,
  type Nino,
  ponerNino,
  sacarTodo,
  siguienteNino,
} from '../progreso/ninosLocal';
import { apuntarAlDia, conexionLista, type Enlace, enlaceDe, enlazar, soltar } from './conexionLocal';
import { huellaDe } from './huella';
import { apuntarSiEstaFuera, siHayInternet } from './sesion';

// Guarda en la cuenta lo que se ha jugado aquí y trae lo que se ha jugado en otro dispositivo. Nunca junta ni pisa: si un niño
// ha jugado en los dos sitios sin conexión, sigue con lo que tiene hasta que un adulto elija.

let turno: Promise<unknown> = Promise.resolve();

/** Espera a que acabe lo que esté hablando con la cuenta. Así, borrar a un niño no coincide con estar guardándolo. */
export function aSolas<T>(hacer: () => Promise<T>): Promise<T> {
  const suyo = turno.then(hacer);
  turno = suyo.catch(() => {});
  return suyo;
}

let enMarcha = false;
let repetir = false;
let ultimoFallo: ErrorApi | null = null;

/**
 * Sin conexión no hace nada, y se queda para la próxima vez.
 * @param sePuedeTraer Se pregunta justo antes de cambiar algo: mientras contestaba el servidor puede haber empezado a jugar.
 * @returns Si ha cambiado algo de aquí, y hay que volver a pintar lo que se ve.
 */
export async function sincronizar(sePuedeTraer: () => boolean): Promise<boolean> {
  if (enMarcha) {
    repetir = true;
    return false;
  }

  enMarcha = true;
  return aSolas(() => guardarYTraer(sePuedeTraer));
}

/** Para cuando un adulto espera delante: acaba cuando se ha hablado con la cuenta, y falla si no se ha podido. */
export async function sincronizarDelTodo(): Promise<void> {
  siHayInternet();
  await aSolas(async () => {}); // Lo que ya estuviera en marcha puede ser de los que solo guardan.
  await sincronizar(() => true);
  await aSolas(async () => {});
  if (ultimoFallo) {
    throw ultimoFallo;
  }
}

async function guardarYTraer(sePuedeTraer: () => boolean): Promise<boolean> {
  let haCambiado = false;
  let llave: string | undefined;
  ultimoFallo = null;
  try {
    do {
      repetir = false;
      llave = conexionLista()?.llave;
      await guardarLoDeAqui();
      if (sePuedeTraer()) {
        haCambiado = (await traerLoNuevo(sePuedeTraer)) || haCambiado;
      }
    } while (repetir);
  } catch (error) {
    if (!(error instanceof ErrorApi)) {
      throw error;
    }
    ultimoFallo = error;
    apuntarSiEstaFuera(llave, error);
  } finally {
    enMarcha = false;
  }
  return haCambiado;
}

// ── De aquí a la cuenta ──

/** Más de los que hacen falta para ponerse de acuerdo: uno por si se perdió la respuesta y otro para guardar. */
const INTENTOS = 3;

async function guardarLoDeAqui(): Promise<void> {
  for (const { id } of leerNinos()) {
    await guardarUno(id);
  }
}

/** De sobra para saber si algo de la cuenta salió de aquí, aunque se perdieran muchas respuestas seguidas. */
const MAXIMO_DE_ENVIADAS = 50;

async function guardarUno(id: number): Promise<void> {
  for (let intento = 0; intento < INTENTOS; intento++) {
    const llave = conexionLista()?.llave;
    const nino = sacarTodo().find((n) => n.id === id);
    if (!llave || !nino) {
      return;
    }
    const enlace = enlaceDe(id) ?? (estaVacio(nino) ? null : { id, cuenta: idAlAzar(), version: 0, huella: '' });
    const huella = huellaDe(nino);
    if (!enlace || enlace.choque || huella === enlace.huella || huella === enlace.rechazada) {
      return;
    }

    // Se apunta antes de mandarlo. Si no se puede, no se manda: al perderse la respuesta parecería de otro dispositivo.
    const enviadas = [...(enlace.enviadas ?? []).filter((h) => h !== huella), huella].slice(-MAXIMO_DE_ENVIADAS);
    if (!enlazar(llave, { ...enlace, enviadas })) {
      return;
    }

    try {
      const version = await guardarNino(llave, enlace.cuenta, enlace.version, nino);
      enlazar(llave, { id, cuenta: enlace.cuenta, version, huella });
      apuntarAlDia(llave);
      return;
    } catch (error) {
      if (tieneEstado(error, 400, 413, 422)) {
        enlazar(llave, { ...enlace, enviadas, rechazada: huella });
        return;
      }
      if (!tieneEstado(error, 409)) {
        throw error;
      }
    }
    if (!(await ponerseDeAcuerdo(llave, { ...enlace, enviadas }))) {
      return;
    }
  }
}

/** En la cuenta hay otra versión. Puede ser de este dispositivo, si se perdió la respuesta. Da `true` si se puede volver a guardar. */
async function ponerseDeAcuerdo(llave: string, enlace: Enlace): Promise<boolean> {
  const hay = await traerNino(llave, enlace.cuenta);
  if (!hay) {
    return enlazar(llave, { ...enlace, version: 0 }); // La cuenta se borró y se creó otra vez.
  }
  const suya = hay.progreso && huellaDe(hay.progreso);
  if (suya && (suya === enlace.huella || enlace.enviadas?.includes(suya))) {
    return enlazar(llave, { id: enlace.id, cuenta: enlace.cuenta, version: hay.version, huella: suya });
  }
  enlazar(llave, { ...enlace, choque: hay.progreso ? 'jugado' : 'borrado' });
  return false;
}

export const estaVacio = ({ datos }: Apartado): boolean => Object.keys(datos).length === 0;

const idAlAzar = (): string => Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => n.toString(16).padStart(2, '0')).join('');

// ── De la cuenta aquí ──

async function traerLoNuevo(sePuede: () => boolean): Promise<boolean> {
  const llave = conexionLista()?.llave;
  if (!llave) {
    return false;
  }

  let haCambiado = false;
  const enLaCuenta = await verNinos(llave);
  apuntarAlDia(llave);
  // Primero los que hay que quitar, para que dejen libre su dibujo.
  for (const { id } of enLaCuenta.filter((n) => n.quitado)) {
    haCambiado = (sePuede() && quitarDeAqui(llave, id)) || haCambiado;
  }
  for (const { id, version } of enLaCuenta.filter((n) => !n.quitado)) {
    const enlace = enlaceEnLaCuenta(id);
    // Al recuperar una copia puede faltar alguien que nadie quitó: se vuelve a traer, y con el mismo número.
    const falta = !leerNinos().some((n) => n.id === enlace?.id);
    if (enlace && ((!falta && enlace.version === version) || noSeToca(enlace))) {
      continue;
    }
    const hay = await traerNino(llave, id);
    if (!sePuede()) {
      return haCambiado;
    }
    haCambiado = (hay !== null && ponerAqui(llave, hay)) || haCambiado;
  }
  return haCambiado;
}

export const enlaceEnLaCuenta = (cuenta: string): Enlace | undefined => conexionLista()?.ninos.find((e) => e.cuenta === cuenta);

/** Un adulto lo ha borrado de la cuenta, y aquí no queda nada suyo por guardar. */
function quitarDeAqui(llave: string, cuenta: string): boolean {
  const enlace = enlaceEnLaCuenta(cuenta);
  if (!enlace || noSeToca(enlace) || !soltar(llave, enlace.id)) {
    return false;
  }
  borrarNino(enlace.id);
  return true;
}

/** Da `false` si aquí hay algo suyo por guardar, si no cabe o si no es lo de un niño. */
export function ponerAqui(llave: string, { id: cuenta, version, progreso }: NinoDeLaCuenta): boolean {
  // Se mira otra vez: mientras llegaba puede haber jugado, lo pueden haber quitado o haber entrado en otra cuenta.
  const conexion = conexionLista();
  const enlace = enlaceEnLaCuenta(cuenta);
  if (conexion?.llave !== llave || !progreso || (enlace && noSeToca(enlace))) {
    return false;
  }

  const id = enlace?.id ?? huecoLibre(conexion.ninos);
  const dibujo = dibujoPara(progreso.dibujo, leerNinos().filter((n) => n.id !== id));
  const nino = dibujo && { id, dibujo, datos: progreso.datos };
  if (!nino || !esApartado(nino)) {
    return false; // Aquí ya no cabe nadie más, o no es lo de un niño.
  }
  try {
    ponerNino(nino);
  } catch {
    return false; // No queda sitio: se sigue con lo que había.
  }
  // Con la huella de lo que queda aquí: si hubo que cambiarle el dibujo, no por eso hay algo que guardar.
  enlazar(llave, { id, cuenta, version, huella: huellaDe(nino) });
  return true;
}

/** «Quitar» es solo de este dispositivo: en la cuenta y en los demás sigue, y aquí no vuelve a aparecer. */
const noSeToca = (enlace: Enlace): boolean => leerQuitados().includes(enlace.id) || hayAlgoPorGuardar(enlace);

export const hayAlgoPorGuardar = (enlace: Enlace): boolean => {
  const nino = sacarTodo().find((n) => n.id === enlace.id);
  return nino !== undefined && (enlace.choque !== undefined || huellaDe(nino) !== enlace.huella);
};

/** En un dispositivo nuevo hay un niño que nadie ha usado: el primero que llega ocupa su sitio. */
function huecoLibre(enlazados: readonly Enlace[]): number {
  const ninos = sacarTodo();
  const sinUsar = ninos.length === 1 && estaVacio(ninos[0]!) && !enlazados.some((e) => e.id === ninos[0]!.id);
  return sinUsar ? ninos[0]!.id : siguienteNino();
}

/** El suyo, salvo que aquí ya lo tenga otro o esta versión no lo conozca. Nulo si no queda ninguno. */
export function dibujoPara(suyo: string, otros: readonly Nino[]): Dibujo | null {
  const libres = DIBUJOS.filter((d) => !otros.some((n) => n.dibujo === d));
  return libres.find((d) => d === suyo) ?? libres[0] ?? null;
}
