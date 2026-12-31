const base = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

/**
 * Generoso a propósito: si el contenedor estaba apagado, la primera respuesta ha llegado
 * a tardar 40 s.
 */
export const TIEMPO_MAXIMO_MS = 90_000;

export const urlApi = (ruta: string): string => `${base}${ruta}`;

export class ErrorApi extends Error {
  constructor(
    mensaje: string,
    readonly estado?: number,
    /** Un corte breve: es probable que el siguiente intento funcione. */
    readonly pasajero = false,
    /** Lo que explica el servidor, si explica algo. */
    readonly detalle: Readonly<Record<string, unknown>> = {},
  ) {
    super(mensaje);
    this.name = 'ErrorApi';
  }
}

/** Cuánto se espera antes de cada nuevo intento: en total, unos 15 segundos. */
export const PAUSAS_REINTENTO_MS = [1000, 2000, 4000, 8000];

/** Demasiadas peticiones, o un contenedor que se está cambiando por otro. */
const ESTADOS_PASAJEROS = [429, 502, 503, 504];

const SIN_CONTENIDO = 204;

type Metodo = 'GET' | 'POST' | 'PUT' | 'DELETE';

interface Peticion {
  cuerpo?: unknown;
  llave?: string;
  /** Para lo que no se debe repetir sin que alguien lo pida, como mandar un correo. */
  sinInsistir?: boolean;
}

/**
 * Un corte breve del Wi-Fi o del servidor se arregla solo: se insiste unas cuantas veces antes de
 * dar error. El siguiente lote se pide por adelantado, así que el niño casi nunca llega a notarlo.
 */
export async function pedirJson<T>(metodo: Metodo, ruta: string, { cuerpo, llave, sinInsistir = false }: Peticion = {}): Promise<T> {
  const opciones: RequestInit = {
    method: metodo,
    headers: { ...(cuerpo !== undefined && { 'Content-Type': 'application/json' }), ...(llave && { Authorization: `Bearer ${llave}` }) },
    ...(cuerpo !== undefined && { body: JSON.stringify(cuerpo) }),
  };
  for (const pausa of sinInsistir ? [] : PAUSAS_REINTENTO_MS) {
    try {
      return await pedirUnaVez<T>(ruta, opciones);
    } catch (error) {
      if (!(error instanceof ErrorApi && error.pasajero)) {
        throw error;
      }
      await new Promise((seguir) => setTimeout(seguir, pausa));
    }
  }
  return pedirUnaVez<T>(ruta, opciones);
}

export const enviarJson = <T>(ruta: string, cuerpo: unknown): Promise<T> => pedirJson<T>('POST', ruta, { cuerpo });

async function pedirUnaVez<T>(ruta: string, opciones: RequestInit): Promise<T> {
  let respuesta: Response;
  try {
    respuesta = await fetch(urlApi(ruta), { ...opciones, signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS) });
  } catch (causa) {
    // Si venció el plazo ya se ha esperado bastante: no se vuelve a empezar.
    const vencido = causa instanceof DOMException && causa.name === 'TimeoutError';
    throw new ErrorApi('No se pudo conectar con el servidor.', undefined, !vencido);
  }

  if (!respuesta.ok) {
    const detalle = (await respuesta.json().catch(() => null)) as Record<string, unknown> | null;
    throw new ErrorApi(`El servidor respondió ${respuesta.status}.`, respuesta.status, ESTADOS_PASAJEROS.includes(respuesta.status), detalle ?? {});
  }

  return (respuesta.status === SIN_CONTENIDO ? undefined : await respuesta.json()) as T;
}

/**
 * Despierta el contenedor del servidor mientras el niño todavía está en el menú,
 * para que el primer reto espere lo menos posible al arranque en frío. Los errores se ignoran.
 */
export function calentarServidor(): void {
  fetch(urlApi('/health'), { signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS) }).catch(() => undefined);
}

/**
 * Lo despierta al abrir la app y cada vez que se vuelve a ella: en la tablet suele quedarse abierta
 * de un día para otro, y para entonces el contenedor ya se ha apagado.
 */
export function mantenerServidorDespierto(): () => void {
  const alCambiar = () => {
    if (document.visibilityState === 'visible') calentarServidor();
  };
  calentarServidor();
  document.addEventListener('visibilitychange', alCambiar);
  return () => document.removeEventListener('visibilitychange', alCambiar);
}
