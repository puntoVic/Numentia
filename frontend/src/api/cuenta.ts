import { ErrorApi, pedirJson } from './cliente';

// Lo que la cuenta guarda de cada niño. La llave es la de la sesión: el servidor sabe por ella de qué familia es.

const RUTA = '/api/cuentas/mia/ninos';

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
