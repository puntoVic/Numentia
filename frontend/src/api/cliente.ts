const base = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

/**
 * Generoso a propósito: si los dos contenedores estaban apagados, la primera respuesta ha llegado
 * a tardar 40 s. Sin conexión no se espera: el navegador falla al momento.
 */
export const TIEMPO_MAXIMO_MS = 90_000;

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
