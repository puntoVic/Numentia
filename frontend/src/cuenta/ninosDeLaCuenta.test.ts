import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { anadirNino, cambiarDibujo, DIBUJOS, leerNinos, quitarNino, sacarTodo } from '../progreso/ninosLocal';
import { Dispositivo, esperar, jugar, quienes, ServidorDePrueba } from './casaDePrueba';
import { enlaceDe, leerConexion, ninosConChoque, olvidarConexion, salir } from './conexionLocal';
import { conectar } from './elegir';
import { borrarDeLaCuenta, cabeOtro, estaAqui, loPendiente, type NinoDeLaLista, siSeQuita, traerDeVuelta, verNinosDeLaCuenta } from './ninosDeLaCuenta';
import { sincronizar } from './sincronizar';

let servidor: ServidorDePrueba;
let tablet: Dispositivo;
let telefono: Dispositivo;

/** Bip y Nube, en la tablet y en el teléfono. Se queda cogido el teléfono. */
beforeEach(async () => {
  vi.useFakeTimers({ now: new Date('2027-01-10T17:00:00') });
  servidor = new ServidorDePrueba();
  tablet = new Dispositivo(servidor.llaves[0]!);
  telefono = new Dispositivo(servidor.llaves[1]!);
  vi.stubGlobal('fetch', servidor.fetch);
  tablet.coger();
  anadirNino('nube');
  jugar(1, 1);
  jugar(3, 2);
  await esperar(conectar(tablet.llave));
  await tablet.abrir();
  telefono.coger();
  await esperar(conectar(telefono.llave));
  await telefono.abrir();
});

afterEach(() => {
  tablet.coger();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const ver = () => esperar(verNinosDeLaCuenta());
const nombres = (lista: NinoDeLaLista[]) => lista.map((n) => `${n.nino.dibujo} ${estaAqui(n) ? 'aquí' : 'fuera'}`);
const elDe = async (dibujo: string) => (await ver()).find((n) => n.nino.dibujo === dibujo)!;

describe('la lista', () => {
  it('da los de aquí sin volver a pedirlos', async () => {
    servidor.peticiones.length = 0;
    expect(nombres(await ver())).toEqual(['bip aquí', 'nube aquí']);
    expect(servidor.peticiones).toEqual(['GET ']);
  });

  it('también da los que se quitaron de aquí, al final, y no los borrados', async () => {
    quitarNino(1);
    expect(nombres(await ver())).toEqual(['nube aquí', 'bip fuera']);
    servidor.poner([...servidor.ninos.keys()][0]!, null);
    expect(nombres(await ver())).toEqual(['nube aquí']);
  });

  it('si en otro sitio hay algo más nuevo, enseña eso y no lo de aquí', async () => {
    tablet.coger();
    jugar(7, 2);
    await tablet.abrir();
    telefono.coger();
    const nube = await elDe('nube');
    expect([nube.version, nube.nino.id, nube.nino.datos['progreso:Dobles']]).toEqual([2, 2, expect.stringContaining('"nivel":7')]);
  });

  it('si la sesión ya no vale, lo apunta', async () => {
    servidor.llaves = [tablet.llave];
    await expect(ver()).rejects.toThrow();
    expect(leerConexion()?.fuera).toBe(true);
  });
});

describe('borrar de la cuenta', () => {
  it('lo borra del servidor, de aquí y de los demás', async () => {
    expect(await esperar(borrarDeLaCuenta(await elDe('nube')))).toBe(true);
    expect([quienes(), servidor.nivelesDe()]).toEqual([['bip 1'], [1, null]]);
    await tablet.abrir();
    expect(quienes()).toEqual(['bip 1']);
    await telefono.abrir();
    expect(quienes()).toEqual(['bip 1']);
  });

  it('también a uno que se había quitado de aquí', async () => {
    quitarNino(2);
    expect(await esperar(borrarDeLaCuenta(await elDe('nube')))).toBe(true);
    expect([quienes(), servidor.nivelesDe()]).toEqual([['bip 1'], [1, null]]);
  });

  it('al borrarlos a todos, en cada dispositivo queda uno que empieza de cero y que no se guarda', async () => {
    for (const nino of await ver()) {
      expect(await esperar(borrarDeLaCuenta(nino))).toBe(true);
    }
    for (const dispositivo of [telefono, tablet]) {
      await dispositivo.abrir();
      await dispositivo.abrir();
      expect(sacarTodo()).toEqual([{ id: expect.any(Number), dibujo: 'bip', datos: {} }]);
    }
    expect(servidor.nivelesDe()).toEqual([null, null]);
  });

  it('quita también lo que aquí estaba por guardar: quien lo borra lo tiene delante', async () => {
    jugar(8, 2);
    expect(await esperar(borrarDeLaCuenta(await elDe('nube')))).toBe(true);
    await telefono.abrir();
    expect([quienes(), servidor.nivelesDe(), ninosConChoque()]).toEqual([['bip 1'], [1, null], []]);
  });

  it('si mientras lo miraba jugó en otro sitio, no borra nada', async () => {
    const visto = await elDe('nube');
    tablet.coger();
    jugar(9, 2);
    await tablet.abrir();
    telefono.coger();
    expect(await esperar(borrarDeLaCuenta(visto))).toBe(false);
    expect([quienes(), servidor.nivelesDe()]).toEqual([['bip 1', 'nube 3'], [1, 9]]);
  });

  it('sin conexión falla y no borra nada', async () => {
    const visto = await elDe('nube');
    servidor.sinConexion = true;
    await expect(esperar(borrarDeLaCuenta(visto))).rejects.toThrow();
    expect(quienes()).toEqual(['bip 1', 'nube 3']);
  });

  it('si se pierde la respuesta, insiste y acaba igual', async () => {
    const visto = await elDe('nube');
    servidor.respuestasPerdidas = 1;
    expect(await esperar(borrarDeLaCuenta(visto))).toBe(true);
    expect([quienes(), servidor.nivelesDe()]).toEqual([['bip 1'], [1, null]]);
  });

  it('no coincide con estar guardándolo', async () => {
    const visto = await elDe('nube');
    jugar(5, 2);
    // Se estaba guardando cuando lo borra: gana lo que llegó antes, y se vuelve a preguntar.
    const [, borrado] = await esperar(Promise.all([sincronizar(() => false), borrarDeLaCuenta(visto)]));
    expect(borrado).toBe(false);
    expect([servidor.nivelesDe(), ninosConChoque()]).toEqual([[1, 5], []]);
  });
});

describe('volver a traer a uno que se quitó', () => {
  beforeEach(() => quitarNino(2));

  it('vuelve con lo último de la cuenta y sigue guardándose', async () => {
    tablet.coger();
    jugar(4, 2);
    await tablet.abrir();
    telefono.coger();
    expect(await esperar(traerDeVuelta((await elDe('nube')).cuenta))).toBe(true);
    expect(quienes()).toEqual(['bip 1', 'nube 4']);

    jugar(5, leerNinos()[1]!.id);
    await telefono.abrir();
    expect(servidor.nivelesDe()).toEqual([1, 5]);
  });

  it('si aquí ya no cabe nadie más no lo trae, y sigue quitado', async () => {
    DIBUJOS.forEach(anadirNino);
    expect(cabeOtro()).toBe(false);
    const { cuenta } = (await ver()).find((n) => !estaAqui(n))!;
    expect(await esperar(traerDeVuelta(cuenta))).toBe(false);

    quitarNino(leerNinos().at(-1)!.id);
    expect(cabeOtro()).toBe(true);
    await telefono.abrir();
    expect(quienes()).toHaveLength(DIBUJOS.length - 1);
  });

  it('a uno que ya está aquí no lo toca', async () => {
    jugar(4, 1);
    expect(await esperar(traerDeVuelta((await elDe('bip')).cuenta))).toBe(false);
    expect(quienes()).toEqual(['bip 4']);
  });
});

describe('lo que falta por guardar', () => {
  const pendientes = () => loPendiente().porGuardar.map((n) => n.dibujo);

  it('nada recién guardado, y quien haya jugado después', async () => {
    expect(pendientes()).toEqual([]);
    expect(leerConexion()?.alDia).toBe(new Date().toISOString());
    jugar(4, 2);
    expect(pendientes()).toEqual(['nube']);
    await telefono.abrir();
    expect(pendientes()).toEqual([]);
  });

  it('uno nuevo cuenta desde que juega', () => {
    anadirNino('zum');
    expect(pendientes()).toEqual([]);
    jugar(1, 3);
    expect(pendientes()).toEqual(['zum']);
  });

  it('sin conexión no se apunta como si estuviera al día', async () => {
    const antes = leerConexion()?.alDia;
    vi.setSystemTime(new Date('2027-01-11T17:00:00'));
    servidor.sinConexion = true;
    jugar(4, 2);
    await telefono.abrir();
    expect(leerConexion()?.alDia).toBe(antes);
  });

  it('lo que la cuenta no quiso va aparte', async () => {
    telefono.local.set('calculo-mental:diario', 'x'.repeat(300_000));
    await telefono.abrir();
    expect([pendientes(), loPendiente().rechazados.map((n) => n.dibujo)]).toEqual([[], ['bip']]);
  });

  it('al borrar a otro se vuelve a probar con lo que no quiso, por si ahora cabe', async () => {
    telefono.local.set('calculo-mental:diario', 'x'.repeat(300_000));
    await telefono.abrir();
    await esperar(borrarDeLaCuenta(await elDe('nube')));
    expect(loPendiente().rechazados).toEqual([]);
    expect(pendientes()).toEqual(['bip']);
  });

  it('quien espera a que un adulto elija no cuenta: no se va a guardar solo', async () => {
    tablet.coger();
    jugar(4, 2);
    await tablet.abrir();
    telefono.coger();
    jugar(5, 2);
    await telefono.abrir();
    expect([ninosConChoque(), enlaceDe(2)?.choque, pendientes()]).toEqual([[2], 'jugado', []]);
  });

  it('al quitarlo dice qué pasa con lo suyo', () => {
    expect(siSeQuita(2)).toBe('sigueEnLaCuenta');
    jugar(4, 2);
    expect(siSeQuita(2)).toBe('faltaPorGuardar');
    anadirNino('zum');
    expect(siSeQuita(3)).toBe('seBorra');
    olvidarConexion();
    expect(siSeQuita(2)).toBe('seBorra');
  });
});

it('de quien no se ha podido guardar nunca, al quitarlo se borra todo', async () => {
  anadirNino('zum');
  jugar(2, 3);
  servidor.sinConexion = true;
  await telefono.abrir();
  expect([enlaceDe(3)?.version, siSeQuita(3)]).toEqual([0, 'seBorra']);
  servidor.sinConexion = false;
  await telefono.abrir();
  expect(siSeQuita(3)).toBe('sigueEnLaCuenta');
});

describe('cerrar la sesión y volver a entrar', () => {
  it('no deja aquí ni la llave ni el correo', async () => {
    await esperar(conectar(telefono.llave, 'alguien@ejemplo.com'));
    expect(leerConexion()?.correo).toBe('alguien@ejemplo.com');
    salir();
    expect(leerConexion()).toBeNull();
    const queda = [...telefono.local.values()].join();
    expect(queda).not.toContain('alguien@ejemplo.com');
    expect(queda).not.toContain(telefono.llave);
    expect(quienes()).toEqual(['bip 1', 'nube 3']);
  });

  it('en la misma cuenta sigue donde estaba, sin preguntar ni repetir a nadie', async () => {
    quitarNino(2);
    salir();
    jugar(4, 1);
    expect(await esperar(conectar(telefono.llave))).toBe(false);
    await telefono.abrir();
    expect([quienes(), servidor.nivelesDe()]).toEqual([['bip 4'], [4, 3]]);
  });

  it('en otra cuenta empieza de nuevo, y olvida la de antes', async () => {
    salir();
    servidor.llaves.push('vecinos.telefono.secreto');
    expect(await esperar(conectar('vecinos.telefono.secreto'))).toBe(true);
    expect(enlaceDe(1)).toBeUndefined();
    olvidarConexion();
    expect(await esperar(conectar(telefono.llave))).toBe(true);
  });

  it('si faltaba elegir, sigue faltando', async () => {
    olvidarConexion();
    expect(await esperar(conectar(telefono.llave))).toBe(true);
    salir();
    expect(await esperar(conectar(telefono.llave))).toBe(true);
  });

  it('borrar la cuenta lo olvida todo, menos lo de los niños', () => {
    cambiarDibujo(2, 'zum');
    salir();
    olvidarConexion();
    expect([...telefono.local.keys()].filter((clave) => clave.startsWith('numentia:cuenta'))).toEqual([]);
    expect(quienes()).toEqual(['bip 1', 'zum 3']);
  });
});
