import { quitarNino, tieneEstado, traerNino, verNinos } from '../api/cuenta';
import { type Apartado, borrarNino, DIBUJOS, leerNinos, type Nino, sacarTodo } from '../progreso/ninosLocal';
import { enlaceDe, enlazar, leerConexion, soltar } from './conexionLocal';
import { conSesion } from './sesion';
import { aSolas, enlaceEnLaCuenta, estaVacio, hayAlgoPorGuardar, ponerAqui } from './sincronizar';

// Los niños de la cuenta, estén o no en este dispositivo, y lo que un adulto puede hacer con cada uno.

export interface NinoDeLaLista {
  cuenta: string;
  version: number;
  /** Con el número que tiene aquí; cero si no está en este dispositivo. */
  nino: Apartado;
}

export const estaAqui = ({ nino }: NinoDeLaLista): boolean => nino.id !== 0;

/** Primero los de este dispositivo, en su orden. */
export const verNinosDeLaCuenta = (): Promise<NinoDeLaLista[]> =>
  conSesion(async (llave) => {
    const lista: NinoDeLaLista[] = [];
    for (const { id: cuenta, version } of (await verNinos(llave)).filter((n) => !n.quitado)) {
      const enlace = enlaceEnLaCuenta(cuenta);
      const deAqui = enlace && sacarTodo().find((n) => n.id === enlace.id);
      if (deAqui && enlace.version === version) {
        lista.push({ cuenta, version, nino: deAqui }); // Es lo mismo, o algo más nuevo que está por guardar.
        continue;
      }
      const hay = await traerNino(llave, cuenta);
      if (hay?.progreso) {
        const { dibujo, datos } = hay.progreso;
        lista.push({ cuenta, version: hay.version, nino: { id: deAqui?.id ?? 0, dibujo: deAqui?.dibujo ?? (dibujo as Nino['dibujo']), datos } });
      }
    }
    const orden = leerNinos().map((n) => n.id);
    const puesto = (n: NinoDeLaLista) => (estaAqui(n) ? orden.indexOf(n.nino.id) : orden.length);
    return lista.sort((a, b) => puesto(a) - puesto(b));
  });

export const cabeOtro = (): boolean => leerNinos().length < DIBUJOS.length;

/** A uno que se quitó de aquí, o que no cabía cuando llegó. Da `false` si no se puede, y entonces no cambia nada. */
export const traerDeVuelta = (cuenta: string): Promise<boolean> =>
  aSolas(() =>
    conSesion(async (llave) => {
      const hay = await traerNino(llave, cuenta);
      const enlace = enlaceEnLaCuenta(cuenta);
      if (!hay || (enlace && leerNinos().some((n) => n.id === enlace.id))) {
        return false;
      }
      // Hay que olvidar al que se quitó: mientras se recuerde, no vuelve.
      if (enlace) {
        soltar(llave, enlace.id);
      }
      const puesto = ponerAqui(llave, hay);
      if (!puesto && enlace) {
        enlazar(llave, enlace);
      }
      return puesto;
    }),
  );

/**
 * De la cuenta, y de aquí si está. De los demás dispositivos se quita la próxima vez que se abra la app en ellos.
 * Da `false` si acaba de guardarse algo suyo que quien lo borra no ha visto, y entonces no borra nada.
 */
export const borrarDeLaCuenta = ({ cuenta, version }: NinoDeLaLista): Promise<boolean> =>
  aSolas(() =>
    conSesion(async (llave) => {
      try {
        await quitarNino(llave, cuenta, version);
      } catch (error) {
        if (tieneEstado(error, 409)) {
          return false;
        }
        throw error;
      }
      const enlace = enlaceEnLaCuenta(cuenta);
      if (enlace && soltar(llave, enlace.id)) {
        borrarNino(enlace.id);
      }
      volverAIntentarLosRechazados(llave);
      return true;
    }),
  );

/** Ahora hay un sitio libre: quizá quepa quien no cabía. */
const volverAIntentarLosRechazados = (llave: string): void =>
  leerConexion()?.ninos.forEach(({ rechazada, ...enlace }) => rechazada && enlazar(llave, enlace));

// ── Cómo va lo de aquí ──

export interface Pendiente {
  /** Los que tienen algo que todavía no está en la cuenta, y se guardará solo. */
  porGuardar: Nino[];
  /** Los que la cuenta no ha querido: ya no caben más, o es demasiado grande. */
  rechazados: Nino[];
}

export function loPendiente(): Pendiente {
  const porGuardar: Nino[] = [];
  const rechazados: Nino[] = [];
  for (const nino of sacarTodo()) {
    const enlace = enlaceDe(nino.id);
    if (enlace?.choque) {
      continue; // Espera a que un adulto elija.
    }
    if (enlace?.rechazada) {
      rechazados.push(nino);
    } else if (enlace ? hayAlgoPorGuardar(enlace) : !estaVacio(nino)) {
      porGuardar.push(nino);
    }
  }
  return { porGuardar, rechazados };
}

export type AlQuitar = 'seBorra' | 'faltaPorGuardar' | 'sigueEnLaCuenta';

/** Qué pasa con lo suyo si se quita de este dispositivo. */
export function siSeQuita(id: number): AlQuitar {
  const enlace = enlaceDe(id);
  if (!enlace || enlace.version === 0) {
    return 'seBorra';
  }
  return hayAlgoPorGuardar(enlace) ? 'faltaPorGuardar' : 'sigueEnLaCuenta';
}
