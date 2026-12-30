// Lo que este dispositivo recuerda de la cuenta. Sin cuenta no hay nada aquí, y la app no carga ni manda nada suyo.

const CLAVE = 'numentia:cuenta';

/** Qué niño de la cuenta es cada uno de los de aquí. */
export interface Enlace {
  /** El número que tiene en este dispositivo. */
  id: number;
  /** El que tiene en la cuenta. */
  cuenta: string;
  /** La última que este dispositivo guardó o trajo; cero si todavía no se ha guardado. */
  version: number;
  /** La huella de lo que había aquí con esa versión. Si ahora es otra, hay algo por guardar. */
  huella: string;
  /** Las de lo que se ha mandado sin saber si llegó: si aparece en la cuenta, es de este dispositivo y no de otro. */
  enviadas?: string[];
  /** La de lo que el servidor no quiso. No se insiste hasta que cambie. */
  rechazada?: string;
  /** Se jugó aquí y en otro sitio. No se guarda ni se trae hasta que un adulto elija. */
  choque?: true;
}

export interface Conexion {
  llave: string;
  ninos: Enlace[];
  /** La sesión ya no vale. Se conserva lo demás para seguir donde estaba al volver a entrar. */
  fuera?: true;
  /** Al entrar había partidas en los dos sitios, y un adulto tiene que elegir. */
  porElegir?: true;
}

export function leerConexion(): Conexion | null {
  try {
    const guardada = JSON.parse(localStorage.getItem(CLAVE) ?? 'null') as Partial<Conexion> | null;
    return typeof guardada?.llave === 'string' && Array.isArray(guardada.ninos) ? (guardada as Conexion) : null;
  } catch {
    return null;
  }
}

/** Da `false` si no cabe. */
export function guardarConexion(conexion: Conexion): boolean {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(conexion));
    return true;
  } catch {
    return false;
  }
}

/** Lo de los niños se queda como está. */
export function olvidarConexion(): void {
  try {
    localStorage.removeItem(CLAVE);
  } catch {
    // Almacenamiento bloqueado: tampoco había nada guardado.
  }
}

/** Lo que se puede usar ahora para guardar y traer. */
export function conexionLista(): Conexion | null {
  const conexion = leerConexion();
  return conexion && !conexion.fuera && !conexion.porElegir ? conexion : null;
}

/**
 * Vuelve a leer antes de cambiar: mientras se esperaba al servidor puede haber cambiado algo. Si han salido o han entrado en
 * otra cuenta, no apunta nada.
 */
function cambiar(llave: string, cambio: (ninos: Enlace[]) => Enlace[]): boolean {
  const conexion = leerConexion();
  return conexion?.llave === llave && guardarConexion({ ...conexion, ninos: cambio(conexion.ninos) });
}

export const enlazar = (llave: string, enlace: Enlace): boolean =>
  cambiar(llave, (ninos) => [...ninos.filter((e) => e.id !== enlace.id && e.cuenta !== enlace.cuenta), enlace]);

export const soltar = (llave: string, id: number): boolean => cambiar(llave, (ninos) => ninos.filter((e) => e.id !== id));

export const enlaceDe = (id: number): Enlace | undefined => leerConexion()?.ninos.find((e) => e.id === id);
