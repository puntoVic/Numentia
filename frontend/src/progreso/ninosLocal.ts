// Quién juega en esta tablet. Cada niño tiene su apartado, y todo lo que la app guarda pasa por aquí. No se guarda
// ningún nombre, solo el dibujo que eligió, y nada de esto sale de la tablet.

const RAIZ = 'calculo-mental:';
const CLAVE_LISTA = `${RAIZ}ninos`;
const CLAVE_SESION = `${RAIZ}quien`;

/** Los dibujos que se pueden elegir. Dos niños no pueden tener el mismo: hay tantos sitios como dibujos. */
export const NOMBRES = { bip: 'Bip', chispa: 'Chispa', cubo: 'Cubo', nube: 'Nube', zum: 'Zum', pompon: 'Pompón' } as const;

export type Dibujo = keyof typeof NOMBRES;

export const DIBUJOS = Object.keys(NOMBRES) as Dibujo[];

export interface Nino {
  id: number;
  dibujo: Dibujo;
}

interface Lista {
  ninos: Nino[];
  /** El número del próximo que se añada. El de uno que se quitó no se reutiliza. */
  siguiente: number;
}

/** Quien ya jugaba cuando solo cabía uno: su progreso sigue donde estaba, sin copiarlo ni moverlo. */
const PRIMERO = 1;

const apartado = (id: number): string => (id === PRIMERO ? RAIZ : `${RAIZ}nino:${id}:`);

// ── La lista ──

function leerLista(): Lista {
  try {
    const guardada = JSON.parse(localStorage.getItem(CLAVE_LISTA) ?? 'null') as Partial<Lista> | null;
    const ninos = Array.isArray(guardada?.ninos) ? admitidos(guardada.ninos) : [];
    if (ninos.length > 0) {
      return { ninos, siguiente: Math.max(Number(guardada!.siguiente) || 0, ...ninos.map((n) => n.id + 1)) };
    }
  } catch {
    // Sin almacenamiento, o con la lista rota: juega el de siempre.
  }
  return { ninos: [{ id: PRIMERO, dibujo: 'bip' }], siguiente: PRIMERO + 1 };
}

/** Un dibujo que esta versión no conoce se cambia por otro: el niño no puede desaparecer de la lista por eso. */
function admitidos(guardados: (Partial<Nino> | null)[]): Nino[] {
  const validos = guardados.filter(
    (n, i): n is Nino => Number.isInteger(n?.id) && n!.id! >= PRIMERO && guardados.findIndex((otro) => otro?.id === n!.id) === i,
  );
  const usados = validos.map((n) => n.dibujo);
  return validos.map(({ id, dibujo }) => {
    if (DIBUJOS.includes(dibujo)) {
      return { id, dibujo };
    }
    const libre = DIBUJOS.find((d) => !usados.includes(d)) ?? DIBUJOS[0]!;
    usados.push(libre);
    return { id, dibujo: libre };
  });
}

function guardarLista(lista: Lista): void {
  try {
    localStorage.setItem(CLAVE_LISTA, JSON.stringify(lista));
  } catch {
    // Almacenamiento lleno o bloqueado: la lista se queda como estaba.
  }
}

/** Siempre hay al menos uno. */
export const leerNinos = (): Nino[] => leerLista().ninos;

/** Empieza de cero. */
export function anadirNino(dibujo: Dibujo): void {
  const { ninos, siguiente } = leerLista();
  if (!ninos.some((n) => n.dibujo === dibujo)) {
    guardarLista({ ninos: [...ninos, { id: siguiente, dibujo }], siguiente: siguiente + 1 });
  }
}

export function cambiarDibujo(id: number, dibujo: Dibujo): void {
  const { ninos, siguiente } = leerLista();
  if (!ninos.some((n) => n.dibujo === dibujo)) {
    guardarLista({ ninos: ninos.map((n) => (n.id === id ? { id, dibujo } : n)), siguiente });
  }
}

/** Borra todo lo suyo, y no se puede recuperar. Al último no se le puede quitar. */
export function quitarNino(id: number): void {
  const { ninos, siguiente } = leerLista();
  const quedan = ninos.filter((n) => n.id !== id);
  if (quedan.length === 0 || quedan.length === ninos.length) {
    return;
  }
  clavesDe(id).forEach((clave) => localStorage.removeItem(clave));
  guardarLista({ ninos: quedan, siguiente });
  if (actual === id) {
    olvidarQuien();
    actual = quedan[0]!.id;
  }
}

/** El apartado del primero es la raíz, donde también están los de los demás y la lista. */
function clavesDe(id: number): string[] {
  const todas = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? '');
  const ajena = (clave: string) => id === PRIMERO && (clave === CLAVE_LISTA || clave.startsWith(`${RAIZ}nino:`));
  return todas.filter((clave) => clave.startsWith(apartado(id)) && !ajena(clave));
}

// ── Quién juega ahora ──

interface Sesion {
  id: number;
  /** Cuándo eligió o, si ha salido de la app desde entonces, cuándo salió. */
  vistaEn: number;
}

/** Tras este rato sin la app delante, la tablet puede haber cambiado de manos. */
export const PAUSA_MS = 10 * 60_000;

/** Dura lo que la app abierta: una actualización, que la recarga, no hace elegir otra vez. */
function leerSesion(): Sesion | null {
  try {
    const sesion = JSON.parse(sessionStorage.getItem(CLAVE_SESION) ?? 'null') as Partial<Sesion> | null;
    return leerNinos().some((n) => n.id === sesion?.id) && Number.isFinite(sesion?.vistaEn) ? (sesion as Sesion) : null;
  } catch {
    return null;
  }
}

function guardarSesion(sesion: Sesion): void {
  try {
    sessionStorage.setItem(CLAVE_SESION, JSON.stringify(sesion));
  } catch {
    // Sin almacenamiento: si se recarga la app, se vuelve a preguntar.
  }
}

let actual = leerSesion()?.id ?? leerNinos()[0]!.id;

export const quienJuega = (): Nino => {
  const ninos = leerNinos();
  return ninos.find((n) => n.id === actual) ?? ninos[0]!;
};

export function elegirNino(id: number, ahora = Date.now()): void {
  actual = id;
  guardarSesion({ id, vistaEn: ahora });
}

/** Mientras se pregunta quién juega, nadie ha elegido todavía: si la app se recarga entonces, se pregunta otra vez. */
export function olvidarQuien(): void {
  try {
    sessionStorage.removeItem(CLAVE_SESION);
  } catch {
    // Almacenamiento bloqueado: tampoco había nada guardado.
  }
}

/** Al dejar de ver la app. */
export function apuntarSalida(ahora = Date.now()): void {
  const sesion = leerSesion();
  if (sesion) {
    guardarSesion({ ...sesion, vistaEn: ahora });
  }
}

/** Con un solo niño no se pregunta nunca. */
export function hayQuePreguntar(ahora = Date.now()): boolean {
  if (leerNinos().length < 2) {
    return false;
  }
  const sesion = leerSesion();
  // En valor absoluto: una tablet que se queda sin batería puede volver con el reloj atrasado.
  return sesion === null || Math.abs(ahora - sesion.vistaEn) > PAUSA_MS;
}

// ── Lo que guarda cada uno ──

/** Como `localStorage`, pero en el apartado de quien juega. También puede fallar: quien lo usa ya cuenta con ello. */
export const almacen = {
  getItem: (clave: string): string | null => localStorage.getItem(apartado(actual) + clave),
  setItem: (clave: string, valor: string): void => localStorage.setItem(apartado(actual) + clave, valor),
  removeItem: (clave: string): void => localStorage.removeItem(apartado(actual) + clave),
};

/** Lee lo de otro niño sin que cambie quién juega: así, lo que mira un adulto no puede acabar mezclado. */
export function mirando<T>(id: number, leer: () => T): T {
  const jugaba = actual;
  actual = id;
  try {
    return leer();
  } finally {
    actual = jugaba;
  }
}
