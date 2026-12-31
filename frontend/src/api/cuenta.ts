import { ErrorApi, pedirJson } from './cliente';

// Las cuentas de los padres. La llave es la de la sesión: el servidor sabe por ella de qué familia es.

const CUENTAS = '/api/cuentas';
const MIA = `${CUENTAS}/mia`;
const RUTA = `${MIA}/ninos`;

// ── Entrar ──

export type TipoDispositivo = 'Otro' | 'Android' | 'IPhone' | 'IPad' | 'Computadora';

/** Lo que hay que devolver con el código: solo sirve en el dispositivo que lo pidió. */
export const pedirCodigo = async (correo: string): Promise<string> =>
  (await pedirJson<{ peticion: string }>('POST', `${CUENTAS}/codigo`, { cuerpo: { correo }, sinInsistir: true })).peticion;

export interface Entrada {
  correo: string;
  peticion: string;
  codigo: string;
  /** El número del texto que ha aceptado. */
  permiso: number;
  dispositivo: TipoDispositivo;
}

/** Da la llave de la sesión. La primera vez crea la cuenta. */
export const entrar = async (entrada: Entrada): Promise<string> =>
  (await pedirJson<{ llave: string }>('POST', `${CUENTAS}/entrar`, { cuerpo: entrada, sinInsistir: true })).llave;

// ── La cuenta ──

export interface DispositivoDeLaCuenta {
  id: string;
  tipo: TipoDispositivo;
  /** El último día que se usó. */
  vistoEn: string;
  esEste: boolean;
}

export const verDispositivos = async (llave: string): Promise<DispositivoDeLaCuenta[]> =>
  (await pedirJson<{ dispositivos: DispositivoDeLaCuenta[] }>('GET', MIA, { llave })).dispositivos;

export const cerrarDispositivo = (llave: string, id: string): Promise<void> => pedirJson('DELETE', `${MIA}/dispositivos/${id}`, { llave });

/** La de este dispositivo. Quien sale no espera a que el servidor conteste. */
export const cerrarSesion = (llave: string): Promise<void> => pedirJson('DELETE', `${MIA}/sesion`, { llave });

/** Todo lo de la familia, en el momento y sin vuelta atrás. */
export const borrarCuenta = (llave: string): Promise<void> => pedirJson('DELETE', MIA, { llave });

// ── Lo que guarda de cada niño ──

/** Lo mismo que lleva la copia en un archivo, y nada más. */
export interface Progreso {
  dibujo: string;
  datos: Record<string, string>;
}

export interface ResumenDeNino {
  /** El de la cuenta, que es el mismo en todos los dispositivos. No es el número que tiene aquí. */
  id: string;
  /** Sube de uno en uno cada vez que se guarda. */
  version: number;
  guardadoEn: string;
  quitado: boolean;
}

export interface NinoDeLaCuenta {
  id: string;
  version: number;
  guardadoEn: string;
  /** Nulo si lo han quitado. */
  progreso: Progreso | null;
}

export const verNinos = async (llave: string): Promise<ResumenDeNino[]> =>
  (await pedirJson<{ ninos: ResumenDeNino[] }>('GET', RUTA, { llave })).ninos;

/** Nulo si la cuenta nunca lo ha tenido. */
export async function traerNino(llave: string, id: string): Promise<NinoDeLaCuenta | null> {
  try {
    return await pedirJson<NinoDeLaCuenta>('GET', `${RUTA}/${id}`, { llave });
  } catch (error) {
    if (tieneEstado(error, 404)) {
      return null;
    }
    throw error;
  }
}

/** Da la versión que queda. Falla con un 409 si en la cuenta ya no está la versión de la que partía; cero si es nuevo. */
export const guardarNino = async (llave: string, id: string, partiaDe: number, { dibujo, datos }: Progreso): Promise<number> =>
  (await pedirJson<{ version: number }>('PUT', `${RUTA}/${id}/desde/${partiaDe}`, { llave, cuerpo: { dibujo, datos } })).version;

/** Falla con un 409 si ha jugado en otro dispositivo desde esa versión. */
export const quitarNino = (llave: string, id: string, version: number): Promise<void> =>
  pedirJson('DELETE', `${RUTA}/${id}/desde/${version}`, { llave });

export const tieneEstado = (error: unknown, ...estados: number[]): boolean =>
  error instanceof ErrorApi && error.estado !== undefined && estados.includes(error.estado);
