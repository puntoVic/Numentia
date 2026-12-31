import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RONDAS_POR_PARTIDA } from '../juego/fugaz';
import { anadirNino, borrarTodo, cambiarDibujo, elegirNino, leerNinos, ponerNino, ponerTodo, quienJuega, quitarNino, sacarTodo, turnoActual } from '../progreso/ninosLocal';
import { guardarRango } from '../progreso/progresoLocal';
import { SIN_RECOMPENSAS } from '../progreso/recompensas';
import { guardarRecompensas, leerRecompensas } from '../progreso/recompensasLocal';
import { guardarReservaFugaz, leerReservaFugaz } from '../progreso/reservaLocal';
import { Dispositivo, esperar, jugar, nivel, quienes, ServidorDePrueba } from './casaDePrueba';
import { leerConexion, ninosConChoque, soltar } from './conexionLocal';
import { conectar } from './elegir';
import { sincronizar, sincronizarDelTodo } from './sincronizar';

const PARTIDA = Array.from({ length: RONDAS_POR_PARTIDA }, () => ({ numeros: [1, 2, 3], suma: 6 }));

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

/** La tablet con una partida ya guardada, y el teléfono recién entrado y con lo mismo. */
async function dosDispositivos(): Promise<void> {
  tablet.coger();
  jugar(1);
  await esperar(conectar(tablet.llave));
  await tablet.abrir();
  telefono.coger();
  await esperar(conectar(telefono.llave));
  await telefono.abrir();
}

describe('sin cuenta', () => {
  it('no manda ni apunta nada', async () => {
    tablet.coger();
    jugar(2);

    expect(await tablet.abrir()).toBe(false);

    expect(servidor.peticiones).toEqual([]);
    expect([...tablet.local.keys()].filter((c) => c.startsWith('numentia:'))).toEqual([]);
  });
});

describe('entre dos dispositivos', () => {
  it('lo que se juega en uno aparece en el otro, en el sitio del niño que nadie había usado', async () => {
    await dosDispositivos();

    expect(quienes()).toEqual(['bip 1']);
    expect(servidor.ninos.size).toBe(1);
  });

  it('se pasan las partidas de uno a otro', async () => {
    await dosDispositivos();
    for (const [dispositivo, otro, n] of [[telefono, tablet, 2], [tablet, telefono, 3], [telefono, tablet, 4]] as const) {
      dispositivo.coger();
      jugar(n);
      await dispositivo.abrir();
      expect(await otro.abrir()).toBe(true);
      expect(nivel()).toBe(n);
    }
    expect([...servidor.ninos.values()][0]!.version).toBe(4);
  });

  it('si no hay nada nuevo no guarda ni cambia nada', async () => {
    await dosDispositivos();
    servidor.peticiones.length = 0;

    expect(await tablet.abrir()).toBe(false);

    expect(servidor.peticiones).toEqual(['GET ']);
  });

  it('dos hermanos juegan a la vez en dos tablets', async () => {
    tablet.coger();
    anadirNino('nube');
    jugar(1, 1);
    jugar(1, 2);
    await esperar(conectar(tablet.llave));
    await tablet.abrir();
    telefono.coger();
    await esperar(conectar(telefono.llave));
    await telefono.abrir();

    tablet.coger();
    jugar(5, 1);
    telefono.coger();
    jugar(4, 2);
    await tablet.abrir();
    await telefono.abrir();
    await tablet.abrir();

    expect(quienes()).toEqual(['bip 5', 'nube 4']);
    telefono.coger();
    expect(quienes()).toEqual(['bip 5', 'nube 4']);
    expect(ninosConChoque()).toEqual([]);
  });

  it('dos niños que se añaden sin conexión son dos, aunque las tablets les den el mismo número', async () => {
    await dosDispositivos();
    tablet.coger();
    anadirNino('nube');
    jugar(3, 2);
    telefono.coger();
    anadirNino('cubo');
    jugar(4, 2);

    await tablet.abrir();
    await telefono.abrir();
    await tablet.abrir();

    expect(quienes()).toEqual(['bip 1', 'nube 3', 'cubo 4']);
    telefono.coger();
    expect(quienes()).toEqual(['bip 1', 'cubo 4', 'nube 3']);
  });

  it('si el dibujo ya lo tiene otro aquí se le pone uno libre, y no por eso se guarda', async () => {
    await dosDispositivos();
    tablet.coger();
    anadirNino('nube');
    jugar(3, 2);
    telefono.coger();
    anadirNino('nube');
    jugar(4, 2);
    await tablet.abrir();
    await telefono.abrir();
    servidor.peticiones.length = 0;

    await telefono.abrir();

    expect(quienes()).toEqual(['bip 1', 'nube 4', 'chispa 3']);
    expect(servidor.peticiones).toEqual(['GET ']);
  });

  it('un cambio de dibujo también llega', async () => {
    await dosDispositivos();
    cambiarDibujo(1, 'zum');
    await telefono.abrir();
    await tablet.abrir();
    expect(quienes()).toEqual(['zum 1']);
  });
});

describe('sin conexión', () => {
  it('se juega igual y se guarda al volver', async () => {
    await dosDispositivos();
    servidor.sinConexion = true;
    jugar(3);
    expect(await telefono.abrir()).toBe(false);
    expect(nivel()).toBe(3);

    servidor.sinConexion = false;
    await telefono.abrir();
    await tablet.abrir();
    expect(nivel()).toBe(3);
  });

  it('si se jugó en los dos sitios no se pisa ninguno, y deja de insistir hasta que se elija', async () => {
    await dosDispositivos();
    tablet.coger();
    jugar(5);
    await tablet.abrir();
    telefono.coger();
    jugar(2);

    expect(await telefono.abrir()).toBe(false);

    expect(nivel()).toBe(2);
    expect(servidor.nivelesDe()).toEqual([5]);
    expect(ninosConChoque()).toEqual([1]);

    jugar(3);
    servidor.peticiones.length = 0;
    await telefono.abrir();
    expect(nivel()).toBe(3);
    expect(servidor.peticiones).toEqual(['GET ']);
  });

  it('mirar el álbum o elegir un rango no es haber jugado: llega lo del otro sin preguntar', async () => {
    await dosDispositivos();
    guardarRecompensas({ ...SIN_RECOMPENSAS, vistas: [] });
    await telefono.abrir();
    await tablet.abrir();
    jugar(5);
    await tablet.abrir();

    telefono.coger();
    guardarRango('SumasHasta', 100);
    guardarRecompensas({ ...leerRecompensas(), vistas: ['dias-1' as never] });

    expect(await telefono.abrir()).toBe(true);
    expect([nivel(), ninosConChoque()]).toEqual([5, []]);
  });
});

describe('si se pierde la respuesta', () => {
  it('reconoce lo que ya había guardado', async () => {
    await dosDispositivos();
    jugar(2);
    servidor.respuestasPerdidas = 1;

    await telefono.abrir();

    expect(ninosConChoque()).toEqual([]);
    expect([...servidor.ninos.values()].map((n) => n.version)).toEqual([2]);
  });

  it('también si se corta del todo y se sigue jugando antes de volver', async () => {
    await dosDispositivos();
    jugar(2);
    servidor.respuestasPerdidas = 1;
    servidor.mientras = () => (servidor.sinConexion = true);
    await telefono.abrir();
    jugar(3);
    await telefono.abrir();
    jugar(4);

    servidor.mientras = () => {};
    servidor.sinConexion = false;
    await telefono.abrir();

    expect(ninosConChoque()).toEqual([]);
    expect(servidor.nivelesDe()).toEqual([4]);
  });

  it('no confunde lo suyo con lo de otro dispositivo que guardó después', async () => {
    await dosDispositivos();
    jugar(2);
    servidor.respuestasPerdidas = 1;
    servidor.mientras = () => (servidor.sinConexion = true);
    await telefono.abrir();
    servidor.mientras = () => {};
    servidor.sinConexion = false;
    await tablet.abrir();
    jugar(5);
    await tablet.abrir();

    telefono.coger();
    jugar(3);
    await telefono.abrir();

    expect(ninosConChoque()).toEqual([1]);
    expect(servidor.nivelesDe()).toEqual([5]);
  });
});

describe('mientras contesta el servidor', () => {
  it('si empieza a jugar no se le cambia nada, y llega al terminar', async () => {
    await dosDispositivos();
    tablet.coger();
    jugar(5);
    await tablet.abrir();

    let enElMenu = true;
    servidor.mientras = () => (enElMenu = false);
    expect(await telefono.abrir(() => enElMenu)).toBe(false);
    expect(nivel()).toBe(1);

    servidor.mientras = () => {};
    expect(await telefono.abrir()).toBe(true);
    expect(nivel()).toBe(5);
  });

  it('si juega una partida corta no se pierde', async () => {
    await dosDispositivos();
    tablet.coger();
    jugar(5);
    await tablet.abrir();

    servidor.mientras = (peticion) => peticion.length > 'GET /'.length && jugar(2);
    await telefono.abrir();

    expect(nivel()).toBe(2);
    servidor.mientras = () => {};
    await telefono.abrir();
    expect(ninosConChoque()).toEqual([1]);
  });

  it('si juega mientras se guarda, lo nuevo se guarda después', async () => {
    await dosDispositivos();
    jugar(2);
    servidor.mientras = (peticion) => peticion.startsWith('PUT') && nivel() === 2 && jugar(3);
    await telefono.abrir();
    await telefono.abrir();
    expect(servidor.nivelesDe()).toEqual([3]);
  });

  it('si salen de la cuenta no apunta nada, y un 401 tardío no cierra la sesión nueva', async () => {
    await dosDispositivos();
    jugar(2);
    servidor.mientras = () => borrarTodo();
    await telefono.abrir();
    expect(leerConexion()).toBeNull();

    servidor.mientras = () => {};
    await esperar(conectar(telefono.llave));
    jugar(2);
    servidor.llaves = [tablet.llave];
    servidor.mientras = () => telefono.local.set('numentia:cuenta', JSON.stringify({ llave: 'otra.sesion.nueva', ninos: [] }));
    await telefono.abrir();
    expect(leerConexion()).toEqual({ llave: 'otra.sesion.nueva', ninos: [] });
  });

  it('a quien espera delante le dice si no ha podido', async () => {
    await dosDispositivos();
    jugar(2);
    servidor.sinConexion = true;
    await expect(esperar(sincronizarDelTodo())).rejects.toThrow();
    servidor.sinConexion = false;
    await esperar(Promise.all([sincronizar(() => false), sincronizarDelTodo()]));
    expect(servidor.nivelesDe()).toEqual([2]);
  });

  it('dos avisos a la vez no guardan dos veces', async () => {
    await dosDispositivos();
    jugar(2);
    servidor.peticiones.length = 0;
    await esperar(Promise.all([sincronizar(() => true), sincronizar(() => true), sincronizar(() => true)]));
    expect(servidor.peticiones.filter((p) => p.startsWith('PUT'))).toHaveLength(1);
  });
});

async function conDosNinos(): Promise<void> {
  tablet.coger();
  anadirNino('nube');
  jugar(1, 1);
  jugar(3, 2);
  await esperar(conectar(tablet.llave));
  await tablet.abrir();
  telefono.coger();
  await esperar(conectar(telefono.llave));
  await telefono.abrir();
}

const enLaCuenta = (numero: number) => [...servidor.ninos.keys()][numero - 1]!;

describe('quitar a un niño', () => {
  it('solo se quita de este dispositivo: ni se borra de la cuenta ni vuelve a aparecer', async () => {
    await conDosNinos();
    tablet.coger();
    quitarNino(2);
    servidor.peticiones.length = 0;

    expect(await tablet.abrir()).toBe(false);
    expect(servidor.peticiones).toEqual(['GET ']);
    expect(await telefono.abrir()).toBe(false);
    expect(quienes()).toEqual(['bip 1', 'nube 3']);

    jugar(5, 2);
    await telefono.abrir();
    expect(await tablet.abrir()).toBe(false);
    expect(quienes()).toEqual(['bip 1']);
    expect(servidor.nivelesDe()).toEqual([1, 5]);
  });

  it('los demás de esa tablet siguen guardando y recibiendo', async () => {
    await conDosNinos();
    quitarNino(2);
    jugar(4, 1);
    await telefono.abrir();
    await tablet.abrir();
    expect(quienes()).toEqual(['bip 4', 'nube 3']);
  });

  it('tampoco vuelve si se perdió la respuesta de lo último que se guardó', async () => {
    await conDosNinos();
    anadirNino('cubo');
    jugar(5, 3);
    servidor.mientras = (peticion) => (servidor.sinConexion = peticion.startsWith('PUT'));
    servidor.respuestasPerdidas = 1;
    await telefono.abrir();
    expect(servidor.nivelesDe()).toEqual([1, 3, 5]);
    quitarNino(3);

    servidor.mientras = () => {};
    servidor.sinConexion = false;
    await telefono.abrir();
    expect(quienes()).toEqual(['bip 1', 'nube 3']);
    expect(servidor.nivelesDe()).toEqual([1, 3, 5]);
  });

  it('si lo quitan mientras llega algo suyo, no aparece', async () => {
    await conDosNinos();
    tablet.coger();
    jugar(5, 2);
    await tablet.abrir();
    telefono.coger();
    servidor.mientras = (peticion) => peticion === `GET /${enLaCuenta(2)}` && quitarNino(2);
    await telefono.abrir();
    expect(quienes()).toEqual(['bip 1']);
  });

  it('al volver a entrar en la cuenta sigue sin aparecer, y soltarlo lo trae otra vez', async () => {
    await conDosNinos();
    quitarNino(2);
    await esperar(conectar(telefono.llave));
    await telefono.abrir();
    expect(quienes()).toEqual(['bip 1']);

    soltar(telefono.llave, 2);
    await telefono.abrir();
    expect(quienes()).toEqual(['bip 1', 'nube 3']);
  });

  it('por uno que ya no está aquí no se pregunta', async () => {
    await conDosNinos();
    jugar(5, 2);
    servidor.poner(enLaCuenta(2), { dibujo: 'nube', datos: {} });
    await telefono.abrir();
    expect(ninosConChoque()).toEqual([2]);
    quitarNino(2);
    expect(ninosConChoque()).toEqual([]);
  });

  it('si vuelve con una copia y ha jugado en otro sitio, se pregunta', async () => {
    await conDosNinos();
    const copia = sacarTodo();
    quitarNino(2);
    tablet.coger();
    jugar(5, 2);
    await tablet.abrir();

    telefono.coger();
    ponerTodo(copia);
    jugar(4, 2);
    await telefono.abrir();
    expect(quienes()).toEqual(['bip 1', 'nube 4']);
    expect(ninosConChoque()).toEqual([2]);
    expect(servidor.nivelesDe()).toEqual([1, 5]);
  });
});

describe('borrar a un niño de la cuenta', () => {
  it('se quita de los demás dispositivos', async () => {
    await conDosNinos();
    servidor.poner(enLaCuenta(2), null);
    expect(await telefono.abrir()).toBe(true);
    expect(quienes()).toEqual(['bip 1']);
  });

  it('quien jugaba allí sin conexión no pierde nada: se pregunta', async () => {
    await conDosNinos();
    jugar(5, 2);
    servidor.poner(enLaCuenta(2), null);

    await telefono.abrir();

    expect(quienes()).toEqual(['bip 1', 'nube 5']);
    expect(ninosConChoque()).toEqual([2]);
  });

  it('que falte en la lista no basta: ni por un fallo del servidor ni por uno de aquí', async () => {
    await conDosNinos();
    const todos = new Map(servidor.ninos);
    servidor.ninos.clear();
    await telefono.abrir();
    expect(quienes()).toEqual(['bip 1', 'nube 3']);

    todos.forEach((nino, id) => servidor.ninos.set(id, nino));
    telefono.local.set('calculo-mental:ninos', 'rota');
    await telefono.abrir();
    expect(servidor.nivelesDe()).toEqual([1, 3]);
  });

  it('donde es el único, se queda en su lugar uno que empieza de cero y que no se guarda', async () => {
    await dosDispositivos();
    cambiarDibujo(1, 'zum');
    await telefono.abrir();
    guardarReservaFugaz(3, []);
    servidor.poner(enLaCuenta(1), null);

    expect(await telefono.abrir()).toBe(true);
    expect(sacarTodo()).toEqual([{ id: 1, dibujo: 'bip', datos: {} }]);
    expect([...telefono.local.keys()].filter((clave) => clave.startsWith('calculo-mental:reserva'))).toEqual([]);

    await telefono.abrir();
    expect(servidor.nivelesDe()).toEqual([null]);
    jugar(1);
    await telefono.abrir();
    expect(servidor.nivelesDe()).toEqual([null, 1]); // Quien juegue ahora ya es otro.
  });

  it('donde es el único y jugó sin conexión, no pierde nada: se pregunta', async () => {
    await dosDispositivos();
    jugar(4);
    servidor.poner(enLaCuenta(1), null);
    await telefono.abrir();
    expect([quienes(), ninosConChoque(), leerConexion()?.ninos[0]?.choque]).toEqual([['bip 4'], [1], 'borrado']);
  });

  it('mientras un adulto tenga que elegir no cambia solo, aunque vuelva a tener lo mismo que la última vez', async () => {
    await dosDispositivos();
    const comoEstaba = sacarTodo()[0]!;
    jugar(4);
    servidor.poner(enLaCuenta(1), null);
    await telefono.abrir();
    ponerNino(comoEstaba);
    await telefono.abrir();
    expect([quienes(), ninosConChoque()]).toEqual([['bip 1'], [1]]);
  });

  it('si a la vez llega alguien nuevo, ocupa el sitio del que había', async () => {
    await dosDispositivos();
    servidor.poner(enLaCuenta(1), null);
    servidor.poner('abcdefabcdefabcd', { dibujo: 'cubo', datos: { 'progreso:Dobles': '{"nivel":4,"recientes":[]}' } });
    await telefono.abrir();
    expect(quienes()).toEqual(['cubo 4']);
  });
});

describe('lo que llega de la cuenta', () => {
  const RARO = 'abcdefabcdefabcd';

  it('no puede tocar la lista ni lo de otro niño', async () => {
    await dosDispositivos();
    const antes = JSON.stringify(sacarTodo());
    servidor.poner(RARO, { dibujo: 'nube', datos: { ninos: '{"ninos":[]}' } });
    await telefono.abrir();
    servidor.poner(RARO, { dibujo: 'nube', datos: { 'nino:2:diario': '[]' } });
    await telefono.abrir();
    servidor.poner(RARO, { dibujo: 'nube', datos: { diario: 3 as never } });
    await telefono.abrir();
    expect(JSON.stringify(sacarTodo())).toBe(antes);
  });

  it('con un dibujo que esta versión no conoce, entra con otro', async () => {
    await dosDispositivos();
    servidor.poner(RARO, { dibujo: 'dragon', datos: { 'progreso:Dobles': '{"nivel":4,"recientes":[]}' } });
    await telefono.abrir();
    expect(quienes()).toEqual(['bip 1', 'chispa 4']);
  });

  it('si ya no caben más dibujos no se añade, ni se pierde', async () => {
    await dosDispositivos();
    (['chispa', 'cubo', 'nube', 'zum', 'pompon'] as const).forEach((d) => anadirNino(d));
    servidor.poner(RARO, { dibujo: 'nube', datos: { diario: '[]' } });
    expect(await telefono.abrir()).toBe(false);
    expect([leerNinos().length, servidor.ninos.has(RARO)]).toEqual([6, true]);
  });

  it('si no queda sitio se sigue con lo que había', async () => {
    await dosDispositivos();
    tablet.coger();
    jugar(5);
    await tablet.abrir();
    telefono.coger();
    guardarReservaFugaz(3, [{ numeros: [1, 2, 3], suma: 6 }]);
    const antes = [...telefono.local].sort();
    const poner = localStorage.setItem.bind(localStorage);
    localStorage.setItem = (clave, valor) => {
      if (valor.includes('"nivel":5')) {
        throw new DOMException('', 'QuotaExceededError');
      }
      poner(clave, valor);
    };

    expect(await esperar(sincronizar(() => true))).toBe(false);

    expect([...telefono.local].sort()).toEqual(antes);
  });

  it('no cambia quién juega, y olvida solo lo que se le estaba preparando a él', async () => {
    tablet.coger();
    anadirNino('nube');
    jugar(1, 1);
    jugar(1, 2);
    await esperar(conectar(tablet.llave));
    await tablet.abrir();
    telefono.coger();
    await esperar(conectar(telefono.llave));
    await telefono.abrir();
    tablet.coger();
    jugar(5, 2);
    await tablet.abrir();

    telefono.coger();
    elegirNino(1);
    guardarReservaFugaz(3, PARTIDA);
    let turno = turnoActual();
    await esperar(sincronizar(() => true));
    expect([quienJuega().id, turnoActual(), leerReservaFugaz(3)]).toEqual([1, turno, PARTIDA]);

    tablet.coger();
    jugar(4, 1);
    await tablet.abrir();
    telefono.coger();
    elegirNino(1);
    turno = turnoActual();
    await esperar(sincronizar(() => true));
    expect([quienJuega().id, turnoActual(), leerReservaFugaz(3)]).toEqual([1, turno + 1, null]);
  });
});

describe('la sesión', () => {
  it('si ya no vale deja de intentarlo, y al volver a entrar sigue donde estaba', async () => {
    await dosDispositivos();
    jugar(2);
    servidor.llaves = [tablet.llave];
    await telefono.abrir();
    expect(leerConexion()?.fuera).toBe(true);
    servidor.peticiones.length = 0;
    await telefono.abrir();
    expect(servidor.peticiones).toEqual([]);

    servidor.llaves.push('familia.otra.secreto');
    expect(await esperar(conectar('familia.otra.secreto'))).toBe(false);
    await telefono.abrir();
    expect(servidor.nivelesDe()).toEqual([2]);
  });

  it('si la cuenta se borró y se creó otra vez, se guarda de nuevo lo de aquí', async () => {
    await dosDispositivos();
    jugar(2);
    servidor.ninos.clear();
    await telefono.abrir();
    expect(servidor.nivelesDe()).toEqual([2]);
    expect(ninosConChoque()).toEqual([]);
  });
});

describe('lo que el servidor no quiere', () => {
  it('no se repite hasta que cambie, y no estorba a los demás', async () => {
    tablet.coger();
    anadirNino('nube');
    tablet.local.set('calculo-mental:diario', 'x'.repeat(300_000));
    jugar(3, 2);
    await esperar(conectar(tablet.llave));
    await tablet.abrir();
    expect(servidor.nivelesDe()).toEqual([3]);

    servidor.peticiones.length = 0;
    await tablet.abrir();
    expect(servidor.peticiones).toEqual(['GET ']);

    tablet.local.set('calculo-mental:diario', '[]');
    await tablet.abrir();
    expect(servidor.ninos.size).toBe(2);
  });
});

describe('recuperar una copia con la cuenta puesta', () => {
  it('lo de la copia se guarda, y a quien no estaba en ella no se le borra', async () => {
    tablet.coger();
    anadirNino('nube');
    jugar(1, 1);
    jugar(3, 2);
    await esperar(conectar(tablet.llave));
    await tablet.abrir();

    ponerTodo([{ id: 1, dibujo: 'bip', datos: { 'progreso:Dobles': '{"nivel":5,"recientes":[]}' } }]);
    await tablet.abrir();

    expect(servidor.nivelesDe()).toEqual([5, 3]);
    expect(quienes()).toEqual(['bip 5', 'nube 3']);
  });
});
