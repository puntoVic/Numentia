import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { almacen, anadirNino, DIBUJOS, leerNinos, mirando, quitarNino, sacarTodo } from '../progreso/ninosLocal';
import { Dispositivo, esperar, ServidorDePrueba } from './casaDePrueba';
import { enlaceDe, ninosConChoque } from './conexionLocal';
import { conectar, resolverChoque, verChoque } from './elegir';

// Cosas al azar en tres dispositivos, siempre las mismas para cada semilla. Cada partida deja una marca, y ninguna puede
// desaparecer sin que un adulto haya elegido perderla.

const SEMILLAS = 60;
const PASOS = 80;
/** Que quepan todos en cada dispositivo, también donde haya además alguien que aún no ha jugado. */
const MAXIMO_DE_NINOS = DIBUJOS.length - 1;

beforeEach(() => vi.useFakeTimers({ now: new Date('2027-01-10T17:00:00') }));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const partidasDe = (datos: Record<string, string> | undefined): string[] => (datos?.diario ?? '').split(',').filter(Boolean);
const lasDeAqui = (id?: number) => sacarTodo().filter((n) => id === undefined || n.id === id).flatMap((n) => partidasDe(n.datos));

it.each(Array.from({ length: SEMILLAS }, (_, i) => i + 1))('no se pierde ninguna partida (%i)', async (semilla) => {
  let estado = semilla * 7919;
  const azar = (n: number) => (estado = (estado * 48271) % 2147483647) % n;

  const servidor = new ServidorDePrueba();
  servidor.llaves = ['familia.a.secreto', 'familia.b.secreto', 'familia.c.secreto'];
  vi.stubGlobal('fetch', servidor.fetch);
  const dispositivos = servidor.llaves.map((llave) => new Dispositivo(llave));
  const perdidasAdrede = new Set<string>();
  const quitados = new Map(dispositivos.map((d) => [d, [] as (string | undefined)[]]));
  let jugadas = 0;
  let nacidos = 0;

  const lasDeLaCuenta = () => [...servidor.ninos.values()].flatMap((n) => partidasDe(n.progreso?.datos));

  const jugar = () => {
    const ninos = leerNinos();
    const { id } = ninos[azar(ninos.length)]!;
    if (!enlaceDe(id) && lasDeAqui(id).length === 0 && nacidos++ >= MAXIMO_DE_NINOS) {
      return;
    }
    mirando(id, () => almacen.setItem('diario', `${almacen.getItem('diario') ?? ''}p${++jugadas},`));
  };
  const elegirLoPendiente = async () => {
    for (const id of ninosConChoque()) {
      const visto = (await esperar(verChoque(id)))!;
      const eleccion = azar(2) ? 'aqui' : 'cuenta';
      const seQuedan = eleccion === 'aqui' ? lasDeAqui(id) : partidasDe(visto.nino?.datos);
      const seVan = eleccion === 'aqui' ? partidasDe(visto.nino?.datos) : lasDeAqui(id);
      if (resolverChoque(id, eleccion, visto)) {
        seVan.filter((p) => !seQuedan.includes(p)).forEach((p) => perdidasAdrede.add(p));
      }
    }
  };
  const abrir = async (dispositivo: Dispositivo) => {
    const antes = (dispositivo.coger(), lasDeAqui());
    const quitadas = new Set([...perdidasAdrede]);
    await dispositivo.abrir();
    // Lo que se juega aquí no lo cambia nadie por algo que no lo lleve.
    expect(antes.filter((p) => !lasDeAqui().includes(p) && !quitadas.has(p))).toEqual([]);
  };

  dispositivos[0]!.coger();
  jugar();
  for (const dispositivo of dispositivos) {
    dispositivo.coger();
    await esperar(conectar(dispositivo.llave));
    await dispositivo.abrir();
  }

  for (let paso = 0; paso < PASOS; paso++) {
    const dispositivo = dispositivos[azar(3)]!;
    dispositivo.coger();
    switch (azar(11)) {
      case 0:
        if (nacidos < MAXIMO_DE_NINOS && leerNinos().length < DIBUJOS.length) {
          nacidos++;
          anadirNino(DIBUJOS.find((d) => !leerNinos().some((n) => n.dibujo === d))!);
          const { id } = leerNinos().at(-1)!;
          mirando(id, () => almacen.setItem('diario', `p${++jugadas},`));
        }
        break;
      case 1:
        if (azar(3) === 0 && leerNinos().length > 1) {
          const { id } = leerNinos()[azar(leerNinos().length)]!;
          // Lo que ya está en la cuenta tiene que seguir allí.
          lasDeAqui(id).filter((p) => !lasDeLaCuenta().includes(p)).forEach((p) => perdidasAdrede.add(p));
          quitados.get(dispositivo)!.push(enlaceDe(id)?.cuenta);
          quitarNino(id);
        }
        break;
      case 2:
        await elegirLoPendiente();
        break;
      case 3:
        servidor.respuestasPerdidas = 1 + azar(8);
        await abrir(dispositivo);
        servidor.respuestasPerdidas = 0;
        break;
      case 4: {
        // Se corta a mitad.
        let quedan = azar(5);
        servidor.mientras = () => (servidor.sinConexion = quedan-- <= 0);
        await abrir(dispositivo);
        servidor.mientras = () => {};
        servidor.sinConexion = false;
        break;
      }
      case 5:
      case 6:
        await abrir(dispositivo);
        break;
      case 7: {
        // Un adulto borra a un niño de la cuenta.
        const [id, guardado] = [...servidor.ninos][azar(servidor.ninos.size)]!;
        if (azar(4) === 0 && guardado.progreso) {
          partidasDe(guardado.progreso.datos).forEach((p) => perdidasAdrede.add(p));
          servidor.poner(id, null);
        }
        break;
      }
      default:
        jugar();
    }
  }

  // Al final todos tienen conexión y los adultos eligen lo que quede pendiente.
  for (let vuelta = 0; vuelta < 4; vuelta++) {
    for (const dispositivo of dispositivos) {
      await abrir(dispositivo);
      await elegirLoPendiente();
      await abrir(dispositivo);
    }
  }

  // Cada dispositivo tiene a todos los de la cuenta menos a los que quitó, e iguales. Aparte puede haber alguien que aún no ha jugado.
  const enLaCuenta = [...servidor.ninos].filter(([, n]) => n.progreso);
  for (const dispositivo of dispositivos) {
    dispositivo.coger();
    const aqui = sacarTodo().map((n) => [enlaceDe(n.id)?.cuenta, n.datos.diario]).filter(([cuenta, diario]) => cuenta || diario);
    const esperados = enLaCuenta.filter(([id]) => !quitados.get(dispositivo)!.includes(id)).map(([id, n]) => [id, n.progreso!.datos.diario]);
    expect(aqui.sort()).toEqual(esperados.sort());
    expect(ninosConChoque()).toEqual([]);
  }
  const quedan = new Set([...lasDeLaCuenta(), ...dispositivos.flatMap((d) => (d.coger(), lasDeAqui()))]);
  expect(Array.from({ length: jugadas }, (_, i) => `p${i + 1}`).filter((p) => !quedan.has(p) && !perdidasAdrede.has(p))).toEqual([]);
});
