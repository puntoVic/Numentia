const base = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

/**
 * Generoso a propósito: si los dos contenedores estaban apagados, la primera respuesta ha llegado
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
  ) {
    super(mensaje);
    this.name = 'ErrorApi';
  }
}

/** Cuánto se espera antes de cada nuevo intento: en total, unos 15 segundos. */
export const PAUSAS_REINTENTO_MS = [1000, 2000, 4000, 8000];

/** Demasiadas peticiones, o un contenedor que se está cambiando por otro. */
const ESTADOS_PASAJEROS = [429, 502, 503, 504];

/**
 * Un corte breve del Wi-Fi o del servidor se arregla solo: se insiste unas cuantas veces antes de
 * dar error. El siguiente lote se pide por adelantado, así que el niño casi nunca llega a notarlo.
 */
export async function enviarJson<T>(ruta: string, cuerpo: unknown): Promise<T> {
  for (const pausa of PAUSAS_REINTENTO_MS) {
    try {
      return await enviarUnaVez<T>(ruta, cuerpo);
    } catch (error) {
      if (!(error instanceof ErrorApi && error.pasajero)) {
        throw error;
      }
      await new Promise((seguir) => setTimeout(seguir, pausa));
    }
  }
  return enviarUnaVez<T>(ruta, cuerpo);
}

async function enviarUnaVez<T>(ruta: string, cuerpo: unknown): Promise<T> {
  let respuesta: Response;
  try {
    respuesta = await fetch(urlApi(ruta), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
    });
  } catch (causa) {
    // Si venció el plazo ya se ha esperado bastante: no se vuelve a empezar.
    const vencido = causa instanceof DOMException && causa.name === 'TimeoutError';
    throw new ErrorApi('No se pudo conectar con el servidor.', undefined, !vencido);
  }

  if (!respuesta.ok) {
    throw new ErrorApi(`El servidor respondió ${respuesta.status}.`, respuesta.status, ESTADOS_PASAJEROS.includes(respuesta.status));
  }

  return (await respuesta.json()) as T;
}

/**
 * Despierta los dos contenedores (gateway y motor) mientras el niño todavía está en el menú,
 * para que el primer reto espere lo menos posible al arranque en frío. Los errores se ignoran.
 */
export function calentarServidor(): void {
  for (const ruta of ['/health', '/api/motor/health']) {
    fetch(urlApi(ruta), { signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS) }).catch(() => undefined);
  }
}

/**
 * Lo despierta al abrir la app y cada vez que se vuelve a ella: en la tablet suele quedarse abierta
 * de un día para otro, y para entonces los contenedores ya se han apagado.
 */
export function mantenerServidorDespierto(): () => void {
  const alCambiar = () => {
    if (document.visibilityState === 'visible') calentarServidor();
  };
  calentarServidor();
  document.addEventListener('visibilitychange', alCambiar);
  return () => document.removeEventListener('visibilitychange', alCambiar);
}
