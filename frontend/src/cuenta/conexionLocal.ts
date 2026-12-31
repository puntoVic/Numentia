import { leerNinos } from '../progreso/ninosLocal';

// Lo que este dispositivo recuerda de la cuenta. Sin cuenta no hay nada aquí, y la app no ejecuta ni manda nada suyo.

const CLAVE = 'numentia:cuenta';
const CLAVE_DE_ANTES = 'numentia:cuenta-de-antes';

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
  /** Se jugó aquí, y también en otro sitio o después de borrarlo de la cuenta. No se guarda ni se trae hasta que un adulto elija. */
  choque?: 'jugado' | 'borrado';
}

export interface Conexion {
  llave: string;
  /** El del adulto, para enseñarlo y para no tener que escribirlo otra vez si la sesión caduca. */
  correo?: string;
  ninos: Enlace[];
  /** La sesión ya no vale. Se conserva lo demás para seguir donde estaba al volver a entrar. */
  fuera?: true;
  /** Al entrar había partidas en los dos sitios, y un adulto tiene que elegir. */
  porElegir?: true;
  /** La última vez que se comprobó que no quedaba nada por guardar. */
  alDia?: string;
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

/** Al borrar la cuenta. Lo de los niños se queda como está. */
export function olvidarConexion(): void {
  try {
    localStorage.removeItem(CLAVE);
    localStorage.removeItem(CLAVE_DE_ANTES);
  } catch {
    // Almacenamiento bloqueado: tampoco había nada guardado.
  }
}

/** El número de la familia en el servidor. No dice quién es, y sin el resto de la llave no sirve para entrar. */
const familiaDe = (llave: string): string => llave.split('.')[0]!;

/**
 * Al cerrar la sesión. Ni la llave ni el correo se quedan aquí. Sí qué niño de la cuenta es cada uno: si vuelve a entrar, sigue
 * donde estaba en vez de tener que elegir entre dos cosas iguales.
 */
export function salir(): void {
  const conexion = leerConexion();
  olvidarConexion();
  try {
    if (conexion && conexion.ninos.length > 0) {
      const { llave, ninos, porElegir } = conexion;
      localStorage.setItem(CLAVE_DE_ANTES, JSON.stringify({ familia: familiaDe(llave), ninos, ...(porElegir && { porElegir }) }));
    }
  } catch {
    // Almacenamiento lleno: si vuelve a entrar, tendrá que elegir.
  }
}

/** Al entrar. Si no cabe da `false`, y no se ha entrado. */
export function empezarConexion(conexion: Conexion): boolean {
  if (!guardarConexion(conexion)) {
    return false;
  }
  localStorage.removeItem(CLAVE_DE_ANTES);
  return true;
}

/** Ha contestado el servidor: lo que no aparezca como pendiente está en la cuenta. */
export function apuntarAlDia(llave: string): void {
  const conexion = leerConexion();
  if (conexion?.llave === llave) {
    guardarConexion({ ...conexion, alDia: new Date().toISOString() });
  }
}

/** Lo que se sabía de esta misma cuenta, tanto si la sesión caducó como si la cerraron. */
export function loQueSeSabiaDe(llave: string): Pick<Conexion, 'ninos' | 'porElegir'> | null {
  const conexion = leerConexion();
  if (conexion) {
    return familiaDe(conexion.llave) === familiaDe(llave) ? conexion : null;
  }
  try {
    const deAntes = JSON.parse(localStorage.getItem(CLAVE_DE_ANTES) ?? 'null') as (Partial<Conexion> & { familia?: string }) | null;
    return deAntes?.familia === familiaDe(llave) && Array.isArray(deAntes.ninos) ? { ninos: deAntes.ninos, porElegir: deAntes.porElegir } : null;
  } catch {
    return null;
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

/** Los que han jugado aquí y en otro sitio. Solo de los que siguen aquí: por uno que se quitó no hay nada que elegir. */
export const ninosConChoque = (): number[] =>
  (conexionLista()?.ninos ?? []).filter((e) => e.choque && leerNinos().some((n) => n.id === e.id)).map((e) => e.id);
