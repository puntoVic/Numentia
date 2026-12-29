import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DominioHabilidad, ResultadoReciente } from '../api/contratos';
import { anotarRespuesta, retosQueFaltan, solicitudDeMision } from './misionLocal';
import { guardarDominio, guardarProgreso, leerDominio, leerProgreso } from './progresoLocal';

beforeEach(() => {
  const guardado = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (clave: string) => guardado.get(clave) ?? null,
    setItem: (clave: string, valor: string) => guardado.set(clave, valor),
  });
});

afterEach(() => vi.unstubAllGlobals());

const habilidad = (nombre: string): DominioHabilidad => ({
  habilidad: nombre,
  probabilidad: 0.5,
  respuestas: 4,
  practicadaEn: '2026-12-22T17:00:00+00:00',
});

const contadas = (nombre: string, respuestas: number): DominioHabilidad => ({ ...habilidad(nombre), respuestas });

const respuesta = (tiempoMs: number): ResultadoReciente => ({
  nivel: 2,
  correcto: true,
  tiempoMs,
  respondidoEn: '2026-12-23T17:00:00.000Z',
});

describe('cuándo hay misión', () => {
  it('con dos retos distintos, aunque no haya cambiado de nivel en ninguno', () => {
    expect(retosQueFaltan()).toBe(2);

    guardarProgreso('Dobles', { nivel: 5, recientes: [] });
    guardarDominio([habilidad('dobles-mezcla')]);
    expect(retosQueFaltan()).toBe(1);

    guardarProgreso('AmigosDel10', { nivel: 5, recientes: [] });
    guardarDominio(['dobles-mezcla', 'complemento-10-mezcla'].map(habilidad));
    expect(retosQueFaltan()).toBe(0);
  });

  it('las respuestas que esperan en la tablet también cuentan', () => {
    guardarProgreso('Dobles', { nivel: 1, recientes: [respuesta(900)] });
    guardarProgreso('RestasHasta10', { nivel: 1, recientes: [respuesta(900)] });
    guardarProgreso('SumasHasta10', { nivel: 1, recientes: [respuesta(900)] });
    expect(retosQueFaltan()).toBe(0);
  });

  it('repetir el mismo reto, o abrir otro y salir sin responder, no basta', () => {
    guardarProgreso('Dobles', { nivel: 3, recientes: [respuesta(900)] });
    guardarProgreso('AmigosDel10', { nivel: 1, recientes: [] });
    guardarDominio(['dobles-hasta-5', 'dobles-hasta-10', 'dobles-casi-dobles'].map(habilidad));
    expect(retosQueFaltan()).toBe(1);
  });

  describe('«Puntos relámpago» y «La balanza» entran tras una partida entera', () => {
    const enLaMision = () => solicitudDeMision().retos.map((r) => r.reto);
    const esperando = (cuantas: number) => Array.from({ length: cuantas }, () => respuesta(900));

    beforeEach(() => guardarProgreso('Dobles', { nivel: 3, recientes: [respuesta(900)] }));

    it.each(['PuntosRelampago', 'Balanza', 'Duelo', 'Maquina'] as const)('%s: con nueve respuestas no, con diez sí', (reto) => {
      guardarProgreso(reto, { nivel: 1, recientes: esperando(9) });
      expect([retosQueFaltan(), enLaMision()]).toEqual([1, ['Dobles']]);

      guardarProgreso(reto, { nivel: 1, recientes: esperando(10) });
      expect([retosQueFaltan(), enLaMision()]).toEqual([0, ['Dobles', reto]]);
    });

    it('suma lo que el motor ya contó, en todos sus niveles, y lo que espera en la tablet', () => {
      guardarProgreso('PuntosRelampago', { nivel: 2, recientes: esperando(2) });
      guardarDominio([contadas('puntos-hasta-5', 5), contadas('puntos-hasta-10', 2), contadas('balanza-un-numero', 9)]);
      expect(enLaMision()).toEqual(['Dobles']);

      guardarDominio([contadas('puntos-hasta-5', 5), contadas('puntos-hasta-10', 3), contadas('balanza-un-numero', 9)]);
      expect(enLaMision()).toEqual(['Dobles', 'PuntosRelampago']);
    });

    it('conocer uno no abre la puerta al otro', () => {
      guardarProgreso('PuntosRelampago', { nivel: 1, recientes: esperando(3) });
      guardarProgreso('Balanza', { nivel: 1, recientes: esperando(12) });
      expect(enLaMision()).toEqual(['Dobles', 'Balanza']);
    });

    it('bastan ellos dos para abrirla', () => {
      guardarProgreso('Dobles', { nivel: null, recientes: [] });
      guardarProgreso('PuntosRelampago', { nivel: 1, recientes: esperando(10) });
      guardarProgreso('Balanza', { nivel: 1, recientes: esperando(10) });
      expect([retosQueFaltan(), enLaMision()]).toEqual([0, ['PuntosRelampago', 'Balanza']]);
    });
  });

  it('no la hay si se perdió a qué retos ha jugado: el motor no sabría de dónde elegir', () => {
    guardarDominio(['dobles-hasta-5', 'dobles-hasta-10', 'suma-10-directa'].map(habilidad));
    expect(retosQueFaltan()).toBe(2);
  });
});

describe('lo que se manda al motor', () => {
  it('solo los retos a los que ha jugado, con sus respuestas sin contar', () => {
    guardarProgreso('Dobles', { nivel: 2, recientes: [respuesta(900)] });
    guardarProgreso('SumasHasta50', { nivel: 1, recientes: [] });
    guardarDominio([habilidad('dobles-hasta-5')]);

    expect(solicitudDeMision()).toEqual({
      retos: [
        { reto: 'Dobles', recientes: [respuesta(900)] },
        { reto: 'SumasHasta50', recientes: [] },
      ],
      dominio: [habilidad('dobles-hasta-5')],
    });
  });

  it('no pasa de lo que el motor admite: van las últimas', () => {
    guardarProgreso('Dobles', { nivel: 2, recientes: Array.from({ length: 84 }, (_, i) => respuesta(i)) });

    const { recientes } = solicitudDeMision().retos[0]!;
    expect([recientes.length, recientes[0]?.tiempoMs, recientes[49]?.tiempoMs]).toEqual([50, 34, 83]);
  });
});

it('una respuesta de la misión espera con las de su reto, y no cambia ni el nivel ni el dominio', () => {
  guardarProgreso('Dobles', { nivel: 3, recientes: [respuesta(1)] });
  guardarDominio([habilidad('dobles-hasta-5')]);

  anotarRespuesta('Dobles', respuesta(2));

  expect(leerProgreso('Dobles')).toEqual({ nivel: 3, recientes: [respuesta(1), respuesta(2)] });
  expect(leerDominio()).toEqual([habilidad('dobles-hasta-5')]);
});
