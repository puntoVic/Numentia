import { guardarNino, type NinoDeLaCuenta, tieneEstado, traerNino, verNinos } from '../api/cuenta';
import { ErrorApi } from '../api/cliente';
import { esApartado } from '../progreso/copiaLocal';
import {
  type Apartado,
  type Dibujo,
  DIBUJOS,
  leerNinos,
  leerQuitados,
  type Nino,
  ponerNino,
  quitarNino,
  sacarTodo,
  siguienteNino,
} from '../progreso/ninosLocal';
import { conexionLista, type Enlace, enlaceDe, enlazar, guardarConexion, leerConexion, soltar } from './conexionLocal';
import { huellaDe } from './huella';

// Guarda en la cuenta lo que se ha jugado aquí y trae lo que se ha jugado en otro dispositivo. Nunca junta ni pisa: si un niño
// ha jugado en los dos sitios sin conexión, sigue con lo que tiene hasta que un adulto elija.

let enMarcha = false;
let repetir = false;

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
  let haCambiado = false;
  let llave: string | undefined;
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
    const conexion = leerConexion();
    if (tieneEstado(error, 401) && conexion?.llave === llave) {
      guardarConexion({ ...conexion!, fuera: true });
    }
  } finally {
    enMarcha = false;
  }
  return haCambiado;
}

// ── De aquí a la cuenta ──

/** Más de los que hacen falta para ponerse de acuerdo: uno por si se perdió la respuesta y otro para guardar. */
const INTENTOS = 3;

async function guardarLoDeAqui(): Promise<void> {
  soltarLosQueYaNoEstan();
  for (const { id } of leerNinos()) {
    await guardarUno(id);
  }
}

/** Al recuperar una copia puede faltar alguien que nadie quitó: se vuelve a traer. El enlace de los quitados se queda, para no traerlos. */
function soltarLosQueYaNoEstan(): void {
  const conexion = conexionLista();
  const estan = [...leerNinos().map((n) => n.id), ...leerQuitados()];
  conexion?.ninos.filter((e) => !estan.includes(e.id)).forEach((e) => soltar(conexion.llave, e.id));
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
  enlazar(llave, { ...enlace, choque: true });
  return false;
}

const estaVacio = ({ datos }: Apartado): boolean => Object.keys(datos).length === 0;

const idAlAzar = (): string => Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => n.toString(16).padStart(2, '0')).join('');

// ── De la cuenta aquí ──

async function traerLoNuevo(sePuede: () => boolean): Promise<boolean> {
  const llave = conexionLista()?.llave;
  if (!llave) {
    return false;
  }

  let haCambiado = false;
  const enLaCuenta = await verNinos(llave);
  const quitarLosQuitados = () => {
    for (const { id } of enLaCuenta.filter((n) => n.quitado)) {
      haCambiado = (sePuede() && quitarDeAqui(llave, id)) || haCambiado;
    }
  };

  quitarLosQuitados(); // Antes de traer, para que dejen libre su dibujo.
  for (const { id, version } of enLaCuenta.filter((n) => !n.quitado)) {
    const enlace = enlaceEnLaCuenta(id);
    if (enlace && (enlace.version === version || noSeToca(enlace))) {
      continue;
    }
    const hay = await traerNino(llave, id);
    if (!sePuede()) {
      return haCambiado;
    }
    haCambiado = (hay !== null && ponerAqui(llave, hay)) || haCambiado;
  }
  quitarLosQuitados(); // Al que era el único de aquí ya se le puede quitar, si ha llegado alguien.
  return haCambiado;
}

const enlaceEnLaCuenta = (cuenta: string): Enlace | undefined => conexionLista()?.ninos.find((e) => e.cuenta === cuenta);

/** Un adulto lo ha borrado de la cuenta. Al último de aquí no se le puede quitar. */
function quitarDeAqui(llave: string, cuenta: string): boolean {
  const enlace = enlaceEnLaCuenta(cuenta);
  if (!enlace || noSeToca(enlace) || leerNinos().length < 2 || !soltar(llave, enlace.id)) {
    return false;
  }
  quitarNino(enlace.id);
  return true;
}

function ponerAqui(llave: string, { id: cuenta, version, progreso }: NinoDeLaCuenta): boolean {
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

const hayAlgoPorGuardar = (enlace: Enlace): boolean => {
  const nino = sacarTodo().find((n) => n.id === enlace.id);
  return enlace.choque === true || (nino !== undefined && huellaDe(nino) !== enlace.huella);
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
