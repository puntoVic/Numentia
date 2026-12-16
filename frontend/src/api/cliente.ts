const base = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

/** Generoso a propósito: si los contenedores estaban apagados, la primera llamada tarda unos segundos. */
const TIEMPO_MAXIMO_MS = 30_000;

export const urlApi = (ruta: string): string => `${base}${ruta}`;

export class ErrorApi extends Error {
  constructor(
    mensaje: string,
    readonly estado?: number,
  ) {
    super(mensaje);
    this.name = 'ErrorApi';
  }
}

export async function enviarJson<T>(ruta: string, cuerpo: unknown): Promise<T> {
  let respuesta: Response;
  try {
    respuesta = await fetch(urlApi(ruta), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS),
    });
  } catch {
    throw new ErrorApi('No se pudo conectar con el servidor.');
  }

  if (!respuesta.ok) {
    throw new ErrorApi(`El servidor respondió ${respuesta.status}.`, respuesta.status);
  }

  return (await respuesta.json()) as T;
}

/**
 * Despierta los dos contenedores (gateway y motor) mientras el niño todavía está en el menú,
 * para que el primer reto no tenga que esperar al arranque en frío. Los errores se ignoran.
 */
export function calentarServidor(): void {
  for (const ruta of ['/health', '/api/motor/health']) {
    fetch(urlApi(ruta), { signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS) }).catch(() => undefined);
  }
}
