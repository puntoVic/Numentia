import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loDeAntes, recuperar } from '../progreso/copiaLocal';
import { anadirNino } from '../progreso/ninosLocal';
import { Dispositivo, esperar, jugar, nivel, quienes, ServidorDePrueba } from './casaDePrueba';
import { leerConexion, ninosConChoque } from './conexionLocal';
import { conectar, elegirTodo, resolverChoque, verChoque, verLoDeLaCuenta } from './elegir';

let servidor: ServidorDePrueba;
let tablet: Dispositivo;
let telefono: Dispositivo;

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2027-01-10T17:00:00') });
  servidor = new ServidorDePrueba();
  tablet = new Dispositivo(servidor.llaves[0]!);
  telefono = new Dispositivo(servidor.llaves[1]!);
  vi.stubGlobal('fetch', servidor.fetch);
});

afterEach(() => {
  tablet.coger();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('al entrar', () => {
  it('no hay que elegir si solo hay partidas en un sitio', async () => {
    tablet.coger();
    jugar(3);
    expect(await esperar(conectar(tablet.llave))).toBe(false);
    await tablet.abrir();
    telefono.coger();
    expect(await esperar(conectar(telefono.llave))).toBe(false);
  });

  async function enLosDosSitios(): Promise<void> {
    tablet.coger();
    anadirNino('nube');
    jugar(3, 1);
    jugar(4, 2);
    await esperar(conectar(tablet.llave));
    await tablet.abrir();
    telefono.coger();
    jugar(5);
    expect(await esperar(conectar(telefono.llave))).toBe(true);
  }

  it('con partidas en los dos sitios no guarda ni trae nada hasta que se elija', async () => {
    await enLosDosSitios();
    servidor.peticiones.length = 0;
    expect(await telefono.abrir()).toBe(false);
    expect(servidor.peticiones).toEqual([]);
    expect(quienes()).toEqual(['bip 5']);
    expect(await esperar(conectar(telefono.llave))).toBe(true);
  });

  it('elegir la cuenta trae a todos, y lo de aquí se puede recuperar', async () => {
    await enLosDosSitios();
    const enLaCuenta = await esperar(verLoDeLaCuenta());
    expect(await esperar(elegirTodo('cuenta', enLaCuenta))).toBe(true);

    expect(quienes()).toEqual(['bip 3', 'nube 4']);
    expect(loDeAntes()?.ninos.map((n) => n.id)).toEqual([1]);
    servidor.peticiones.length = 0;
    await telefono.abrir();
    expect(servidor.peticiones).toEqual(['GET ']);
  });

  it('elegir lo de aquí cambia la cuenta y llega a los demás, y lo de la cuenta se puede recuperar', async () => {
    await enLosDosSitios();
    const enLaCuenta = await esperar(verLoDeLaCuenta());
    expect(await esperar(elegirTodo('aqui', enLaCuenta))).toBe(true);
    await telefono.abrir();

    expect(quienes()).toEqual(['bip 5']);
    expect(servidor.nivelesDe()).toEqual([null, null, 5]);
    await tablet.abrir();
    expect(quienes()).toEqual(['bip 5']);

    telefono.coger();
    expect(recuperar(loDeAntes()!)).toBe(true);
    expect(quienes()).toEqual(['bip 3', 'nube 4']);
  });

  it('si la cuenta se vacía mientras se elige, no se borra lo de aquí', async () => {
    await enLosDosSitios();
    expect(await esperar(elegirTodo('cuenta', []))).toBe(false);
    expect(quienes()).toEqual(['bip 5']);
  });

  it('si se corta a medias se puede volver a elegir', async () => {
    await enLosDosSitios();
    const enLaCuenta = await esperar(verLoDeLaCuenta());
    servidor.sinConexion = true;
    await expect(esperar(elegirTodo('aqui', enLaCuenta))).rejects.toThrow();
    expect(leerConexion()?.porElegir).toBe(true);
    expect(quienes()).toEqual(['bip 5']);
  });
});

it('ir y volver entre lo de aquí y lo de la cuenta no repite a nadie', async () => {
  tablet.coger();
  jugar(3);
  anadirNino('nube');
  jugar(2, 2);
  await esperar(conectar(tablet.llave));
  await tablet.abrir();
  telefono.coger();
  jugar(1);
  await esperar(conectar(telefono.llave));
  expect(await esperar(elegirTodo('cuenta', await esperar(verLoDeLaCuenta())))).toBe(true);
  await telefono.abrir();

  for (const bip of ['bip 1', 'bip 3', 'bip 1']) {
    recuperar(loDeAntes()!);
    await telefono.abrir();
    expect([...quienes()].sort()).toEqual([bip, 'nube 2']);
    expect(servidor.ninos.size).toBe(2);
  }
});

describe('cuando un niño ha jugado en dos sitios', () => {
  beforeEach(async () => {
    tablet.coger();
    jugar(1);
    await esperar(conectar(tablet.llave));
    await tablet.abrir();
    telefono.coger();
    await esperar(conectar(telefono.llave));
    await telefono.abrir();
    tablet.coger();
    jugar(5);
    await tablet.abrir();
    telefono.coger();
    jugar(2);
    await telefono.abrir();
    expect(ninosConChoque()).toEqual([1]);
  });

  it('quedarse con lo de la cuenta', async () => {
    expect(resolverChoque(1, 'cuenta', (await esperar(verChoque(1)))!)).toBe(true);
    await telefono.abrir();

    expect([nivel(), servidor.nivelesDe(), ninosConChoque()]).toEqual([5, [5], []]);
    recuperar(loDeAntes()!);
    expect(nivel()).toBe(2);
  });

  it('quedarse con lo de aquí', async () => {
    expect(resolverChoque(1, 'aqui', (await esperar(verChoque(1)))!)).toBe(true);
    await telefono.abrir();

    expect([nivel(), servidor.nivelesDe(), ninosConChoque()]).toEqual([2, [2], []]);
    await tablet.abrir();
    expect(nivel()).toBe(2);
    telefono.coger();
    recuperar(loDeAntes()!);
    expect(nivel()).toBe(5);
  });

  it('si juega otra vez en el otro mientras se elige, se vuelve a preguntar', async () => {
    const visto = (await esperar(verChoque(1)))!;
    tablet.coger();
    jugar(4);
    await tablet.abrir();

    telefono.coger();
    resolverChoque(1, 'aqui', visto);
    await telefono.abrir();

    expect([nivel(), servidor.nivelesDe(), ninosConChoque()]).toEqual([2, [4], [1]]);
  });

  it('si en el otro lo quitaron, quedarse con lo de aquí lo devuelve', async () => {
    servidor.poner([...servidor.ninos.keys()][0]!, null);
    const visto = (await esperar(verChoque(1)))!;
    expect(visto.nino).toBeNull();
    expect(resolverChoque(1, 'aqui', visto)).toBe(true);
    await telefono.abrir();
    expect(servidor.nivelesDe()).toEqual([2]);
  });

  it('si la cuenta ya no lo tiene, se guarda como si fuera nuevo', async () => {
    servidor.ninos.clear();
    expect(resolverChoque(1, 'aqui', (await esperar(verChoque(1)))!)).toBe(true);
    await telefono.abrir();
    expect(servidor.nivelesDe()).toEqual([2]);
  });

  it('lo que esta versión no entiende no se toma por borrado', async () => {
    servidor.poner([...servidor.ninos.keys()][0]!, { dibujo: 'nube', datos: { diario: 5 as never } });
    await expect(esperar(verChoque(1))).rejects.toThrow('versión más nueva');
  });

  it('se puede aceptar que lo borraron, y volver atrás', async () => {
    servidor.poner([...servidor.ninos.keys()][0]!, null);
    expect(resolverChoque(1, 'cuenta', (await esperar(verChoque(1)))!)).toBe(true);
    await telefono.abrir();
    expect([quienes(), ninosConChoque(), servidor.nivelesDe()]).toEqual([['bip null'], [], [null]]);
    recuperar(loDeAntes()!);
    expect(quienes()).toEqual(['bip 2']);
  });

  it('se puede aceptar que lo borraron si aquí queda alguien más', async () => {
    anadirNino('cubo');
    servidor.poner([...servidor.ninos.keys()][0]!, null);
    expect(resolverChoque(1, 'cuenta', (await esperar(verChoque(1)))!)).toBe(true);
    await telefono.abrir();
    expect(quienes()).toEqual(['cubo null']);
    expect(await esperar(verChoque(1))).toBeNull();
  });
});
