import { vi } from 'vitest';
import type { Progreso } from '../api/cuenta';
import { elegirNino, leerNinos, mirando, olvidarQuien, sacarTodo } from '../progreso/ninosLocal';
import { guardarProgreso, leerProgreso } from '../progreso/progresoLocal';
import { sincronizar } from './sincronizar';

// Para las pruebas: un servidor que cumple el mismo contrato que el de verdad, y dispositivos que se turnan.

interface Guardado {
  version: number;
  guardadoEn: string;
  progreso: Progreso | null;
}

export class ServidorDePrueba {
  readonly ninos = new Map<string, Guardado>();
  readonly peticiones: string[] = [];
  llaves = ['familia.tablet.secreto', 'familia.telefono.secreto'];
  sinConexion = false;
  /** Cuántas de las próximas se cumplen sin que llegue la respuesta. */
  respuestasPerdidas = 0;
  /** Se llama antes de contestar: lo que pasa mientras se espera. */
  mientras: (peticion: string) => void = () => {};

  readonly fetch = async (url: string, { method = 'GET', headers, body }: RequestInit = {}): Promise<Response> => {
    if (this.sinConexion) {
      throw new TypeError('Failed to fetch');
    }
    const peticion = `${method} ${url.replace('/api/cuentas/mia/ninos', '')}`;
    this.peticiones.push(peticion);
    const llave = (headers as Record<string, string>).Authorization?.replace('Bearer ', '') ?? '';
    const respuesta = this.llaves.includes(llave) ? this.contestar(peticion, body as string | undefined) : new Response(null, { status: 401 });
    this.mientras(peticion);
    if (this.respuestasPerdidas > 0) {
      this.respuestasPerdidas--;
      throw new TypeError('Failed to fetch');
    }
    return respuesta;
  };

  /** Lo que habría si otro dispositivo guardara. */
  poner(id: string, progreso: Progreso | null, version = (this.ninos.get(id)?.version ?? 0) + 1): void {
    this.ninos.set(id, { version, guardadoEn: new Date().toISOString(), progreso });
  }

  nivelesDe = (): (number | null)[] =>
    [...this.ninos.values()].map(({ progreso }) => progreso && (JSON.parse(progreso.datos['progreso:Dobles'] ?? '{}') as { nivel: number }).nivel);

  private contestar(peticion: string, cuerpo?: string): Response {
    const [, metodo, id, desde] = /^(\w+) (?:\/([0-9a-f]{16}))?(?:\/desde\/(\d+))?$/.exec(peticion) ?? [];
    if (metodo === 'GET' && !id) {
      return Response.json({
        ninos: [...this.ninos].map(([id, { version, guardadoEn, progreso }]) => ({ id, version, guardadoEn, quitado: progreso === null })),
      });
    }
    const hay = this.ninos.get(id ?? '');
    if (metodo === 'GET') {
      return hay ? Response.json({ id, ...hay }) : new Response(null, { status: 404 });
    }
    if (metodo === 'DELETE' && desde === '0') {
      return new Response(null, { status: 404 }); // Esa ruta no existe: la primera versión es la 1.
    }
    if (metodo === 'DELETE' && !hay?.progreso) {
      return new Response(null, { status: 204 });
    }
    if ((hay?.version ?? 0) !== Number(desde)) {
      return new Response(null, { status: 409 });
    }
    if (metodo === 'DELETE') {
      this.poner(id!, null);
      return new Response(null, { status: 204 });
    }
    const progreso = JSON.parse(cuerpo!) as Progreso;
    if (JSON.stringify(progreso).length > 300_000) {
      return new Response(null, { status: 400 });
    }
    this.poner(id!, progreso);
    return Response.json({ version: this.ninos.get(id!)!.version });
  }
}

const almacen = (mapa: Map<string, string>) => ({
  get length() {
    return mapa.size;
  },
  key: (i: number) => [...mapa.keys()][i] ?? null,
  getItem: (clave: string) => mapa.get(clave) ?? null,
  setItem: (clave: string, valor: string) => void mapa.set(clave, valor),
  removeItem: (clave: string) => void mapa.delete(clave),
});

export class Dispositivo {
  readonly local = new Map<string, string>();
  private readonly sesion = new Map<string, string>();

  constructor(readonly llave: string) {}

  /** A partir de aquí, la app es la de este dispositivo. */
  coger(): void {
    vi.stubGlobal('localStorage', almacen(this.local));
    vi.stubGlobal('sessionStorage', almacen(this.sesion));
    elegirNino(leerNinos()[0]!.id);
    olvidarQuien();
  }

  /** Al volver al menú. */
  async abrir(sePuedeTraer: () => boolean = () => true): Promise<boolean> {
    this.coger();
    return esperar(sincronizar(sePuedeTraer));
  }
}

/** Con el reloj de la prueba, para que los reintentos no tarden. */
export async function esperar<T>(promesa: Promise<T>): Promise<T> {
  const final = promesa.then(
    (valor) => ({ valor }),
    (error: unknown) => ({ error }),
  );
  await vi.runAllTimersAsync();
  const resultado = await final;
  if ('error' in resultado) {
    throw resultado.error;
  }
  return resultado.valor;
}

/** Una partida, contada por el nivel en que se queda. */
export const jugar = (nivel: number, id = leerNinos()[0]!.id): void => mirando(id, () => guardarProgreso('Dobles', { nivel, recientes: [] }));

export const nivel = (id = leerNinos()[0]!.id): number | null => mirando(id, () => leerProgreso('Dobles').nivel);

/** Cada niño con su nivel: «bip 3». */
export const quienes = (): string[] => sacarTodo().map(({ id, dibujo }) => `${dibujo} ${nivel(id)}`);
