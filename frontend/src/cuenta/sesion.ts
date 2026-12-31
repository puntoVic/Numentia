import { ErrorApi } from '../api/cliente';
import { tieneEstado } from '../api/cuenta';
import { guardarConexion, leerConexion } from './conexionLocal';

/** Caducó, la cerraron desde otro dispositivo o borraron la cuenta. */
export function apuntarSiEstaFuera(llave: string | undefined, error: unknown): void {
  const conexion = leerConexion();
  if (tieneEstado(error, 401) && conexion?.llave === llave) {
    guardarConexion({ ...conexion!, fuera: true });
  }
}

/** Cuando el dispositivo ya sabe que no hay, se dice enseguida en vez de insistir durante quince segundos. */
export function siHayInternet(): void {
  if (navigator.onLine === false) {
    throw new ErrorApi('No hay internet.', undefined, true);
  }
}

/** Pide algo a la cuenta con la sesión de este dispositivo. */
export async function conSesion<T>(pedir: (llave: string) => Promise<T>): Promise<T> {
  const llave = leerConexion()?.llave;
  if (!llave) {
    throw new ErrorApi('No hay ninguna sesión abierta.', 401);
  }
  siHayInternet();
  try {
    return await pedir(llave);
  } catch (error) {
    apuntarSiEstaFuera(llave, error);
    throw error;
  }
}
