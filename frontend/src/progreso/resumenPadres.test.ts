import { describe, expect, it } from 'vitest';
import type { DominioHabilidad, TipoReto } from '../api/contratos';
import type { DiaDeDiario, Fallo, Practica } from './diarioLocal';
import { habilidadDe } from './habilidades';
import { pasoDe } from './pasos';
import type { ProgresoReto } from './progresoLocal';
import { contarAciertos, type Guardado, haceCuanto, haJugado, resumirParaPadres } from './resumenPadres';

/** Un lunes. */
const HOY = '2026-12-28';

const practica = (reto: TipoReto, nivel: number, respuestas: number, aciertos: number, ...cuentas: string[]): Practica => ({
  reto,
  nivel,
  respuestas,
  aciertos,
  fallos: cuentas.map((cuenta): Fallo => ({ cuenta, veces: 1 })),
});

const dia = (fecha: string, ...retos: Practica[]): DiaDeDiario => ({ dia: fecha, retos, fugaces: { respuestas: 0, aciertos: 0 } });

const dominio = (reto: TipoReto, nivel: number, probabilidad: number, practicadaEn = '2026-12-20T18:00:00Z'): DominioHabilidad => ({
  habilidad: habilidadDe(reto, nivel),
  probabilidad,
  respuestas: 8,
  practicadaEn,
});

interface Datos extends Partial<Pick<Guardado, 'hoy' | 'diario' | 'dominio'>> {
  progreso?: Partial<Record<TipoReto, Partial<ProgresoReto>>>;
  elegidos?: { SumasHasta?: TipoReto; RestasHasta?: TipoReto };
}

const guardado = ({ progreso = {}, elegidos = {}, ...datos }: Datos = {}): Guardado => ({
  hoy: HOY,
  diario: [],
  dominio: [],
  ...datos,
  progreso: (reto) => ({ nivel: null, recientes: [], ...progreso[reto] }),
  elegido: (juego) => elegidos[juego] ?? `${juego}10`,
});

const resumir = (datos?: Datos) => resumirParaPadres(guardado(datos));
const fila = (datos: Datos, juego: string) => resumir(datos).juegos.find((f) => f.juego === juego)!;
const estados = (datos: Datos, juego: string) => fila(datos, juego).pasos.map((p) => p.estado);

describe('esta semana', () => {
  it('va de lunes a domingo', () => {
    const diario = ['2026-12-20', '2026-12-21', '2026-12-23', '2026-12-27', HOY].map((d) => dia(d, practica('Dobles', 1, 10, 8)));
    expect(resumir({ diario, hoy: '2026-12-24' }).semana).toEqual({
      dias: ['jugo', 'no', 'jugo', 'falta', 'falta', 'falta', 'jugo'], // el domingo 27 ya está en el diario: el reloj cambió
      ejercicios: 30,
      aciertos: 24,
    });
    expect(resumir({ diario }).semana.dias).toEqual(['jugo', ...Array(6).fill('falta')]);
    expect(resumir({ diario, hoy: '2026-12-27' }).semana.dias).toEqual(['jugo', 'no', 'jugo', 'no', 'no', 'no', 'jugo']);
  });

  it('cambia bien de año', () => {
    const diario = [dia('2026-12-31', practica('Dobles', 1, 10, 8))];
    expect(resumir({ diario, hoy: '2027-01-02' }).semana.dias).toEqual(['no', 'no', 'no', 'jugo', 'no', 'falta', 'falta']);
  });

  it('cuenta también «Números fugaces»', () => {
    const diario = [{ ...dia(HOY, practica('Dobles', 1, 10, 8)), fugaces: { respuestas: 5, aciertos: 4 } }];
    expect(resumir({ diario }).semana).toMatchObject({ ejercicios: 15, aciertos: 12 });
  });

  it.each([
    [0, 0, 'Todavía no ha jugado.'],
    [1, 1, '1 ejercicio, bien a la primera.'],
    [1, 0, '1 ejercicio.'],
    [6, 5, '6 ejercicios, 5 bien a la primera.'],
    [20, 20, '20 ejercicios, todos bien a la primera.'],
    [84, 67, '84 ejercicios. De cada 10, 8 bien a la primera.'],
    [40, 39, '40 ejercicios. De cada 10, 9 bien a la primera.'],
    [40, 1, '40 ejercicios. De cada 10, 1 bien a la primera.'],
    [12, 0, '12 ejercicios.'],
  ])('%i ejercicios con %i aciertos', (ejercicios, aciertos, texto) => {
    expect(contarAciertos(ejercicios, aciertos)).toBe(texto);
  });
});

describe('qué le cuesta', () => {
  it('lo que más falla, con las cuentas que más se repiten', () => {
    const diario = [
      dia('2026-12-26', practica('SumasHasta20', 3, 5, 3, '8 + 5', '9 + 4'), practica('Dobles', 3, 10, 7, '6 + 7')),
      dia(HOY, practica('SumasHasta20', 3, 4, 2, '7 + 8', '8 + 5'), practica('AmigosDel10', 1, 10, 10)),
    ];
    expect(resumir({ diario }).foco).toEqual({
      tipo: 'cuesta',
      paso: pasoDe('SumasHasta20', 3),
      color: '#138A55',
      fallos: 4,
      respuestas: 9,
      cuentas: ['8 + 5', '7 + 8', '9 + 4'],
    });
    expect(resumir({ diario }).casa).toBe(pasoDe('SumasHasta20', 3).casa);
  });

  it('junta los rangos que practican lo mismo, y enseña el último', () => {
    const diario = [dia('2026-12-27', practica('SumasHasta100', 2, 3, 1, '67 + 5')), dia(HOY, practica('SumasHasta50', 2, 3, 2, '37 + 5'), practica('Dobles', 1, 14, 14))];
    expect(resumir({ diario }).foco).toMatchObject({ respuestas: 6, fallos: 3, paso: pasoDe('SumasHasta50', 2) });
  });

  it('si dos cosas le cuestan igual, la más reciente', () => {
    const diario = [dia('2026-12-26', practica('Dobles', 1, 8, 4)), dia(HOY, practica('Balanza', 1, 8, 4), practica('AmigosDel10', 1, 8, 4))];
    expect(resumir({ diario }).foco).toMatchObject({ tipo: 'cuesta', paso: pasoDe('AmigosDel10', 1) });
  });

  it('no señala lo que ya domina, un despiste ni lo que falló hace un mes', () => {
    const muchos = practica('Dobles', 1, 30, 30);
    const base = { progreso: { Dobles: { nivel: 2 } } };

    const dominada = [dia(HOY, muchos, practica('Balanza', 1, 10, 6))];
    expect(resumir({ ...base, diario: dominada }).foco.tipo).toBe('cuesta');
    expect(resumir({ ...base, diario: dominada, dominio: [dominio('Balanza', 1, 0.96)] }).foco.tipo).toBe('sigue');

    for (const despiste of [practica('Balanza', 1, 4, 1), practica('Balanza', 1, 5, 4), practica('Balanza', 1, 10, 8)]) {
      expect(resumir({ ...base, diario: [dia(HOY, muchos, despiste)] }).foco.tipo).toBe('sigue');
    }

    expect(resumir({ ...base, diario: [dia('2026-12-14', practica('Balanza', 1, 10, 2)), dia(HOY, muchos)] }).foco.tipo).toBe('sigue');
    expect(resumir({ ...base, diario: [dia('2026-12-15', practica('Balanza', 1, 10, 2)), dia(HOY, muchos)] }).foco.tipo).toBe('cuesta');
  });

  it('con pocas respuestas recientes, todavía es pronto', () => {
    expect(resumir({ diario: [dia(HOY, practica('Dobles', 1, 19, 19))] }).foco).toEqual({ tipo: 'pronto' });
    // El primer día falla mucho porque está aprendiendo a jugar.
    expect(resumir({ diario: [dia(HOY, practica('Dobles', 1, 10, 4, '4 + 4'))] }).foco).toEqual({ tipo: 'pronto' });
    // El día de la actualización: domina cosas, pero el diario está vacío.
    const datos: Datos = { dominio: [dominio('SumasHasta100', 1, 0.97)], progreso: { SumasHasta100: { nivel: 2 } } };
    expect(resumir(datos).foco).toEqual({ tipo: 'pronto' });
    expect(resumir(datos).casa).toBe(pasoDe('SumasHasta100', 2).casa);
    expect(resumir().casa).toBe(pasoDe('AmigosDel10', 1).casa);
  });

  it('si nada se le atasca, dice qué toca ahora en lo último que practicó', () => {
    const diario = [dia(HOY, practica('Dobles', 2, 10, 10), practica('SumasHasta20', 3, 10, 10))];
    const datos: Datos = {
      diario,
      dominio: [dominio('SumasHasta20', 3, 0.97), dominio('Dobles', 2, 0.97)],
      progreso: { SumasHasta20: { nivel: 3 }, Dobles: { nivel: 3 } },
    };
    expect(resumir(datos).foco).toEqual({ tipo: 'sigue', paso: pasoDe('SumasHasta20', 4), color: '#138A55' });

    const domina = [4, 5].map((nivel) => dominio('SumasHasta20', nivel, 0.97));
    expect(resumir({ ...datos, dominio: [...datos.dominio!, ...domina] }).foco).toMatchObject({ paso: pasoDe('Dobles', 3) });
  });

  it('y si domina todo lo que ha jugado, también lo dice', () => {
    const datos: Datos = {
      diario: [dia(HOY, practica('Dobles', 5, 20, 20))],
      dominio: [dominio('Dobles', 5, 0.99)],
      progreso: { Dobles: { nivel: 5 } },
    };
    expect(resumir(datos).foco).toEqual({ tipo: 'todo' });
  });
});

describe('qué le va saliendo', () => {
  it('sin haber jugado, todo por descubrir', () => {
    expect(haJugado(guardado())).toBe(false);
    const juegos = resumir().juegos;
    expect(juegos.map((f) => f.titulo)).toEqual([
      'Completa 10',
      'Dobles y casi dobles',
      'Sumas hasta 10',
      'Restas hasta 10',
      'Puntos relámpago',
      'La balanza',
      'Duelo de cantidades',
      'La máquina misteriosa',
    ]);
    expect(new Set(juegos.flatMap((f) => f.pasos.map((p) => p.estado)))).toEqual(new Set(['descubrir']));
  });

  it('según el dominio que calcula el motor', () => {
    const datos: Datos = { dominio: [dominio('Dobles', 1, 0.95), dominio('Dobles', 2, 0.94)], progreso: { Dobles: { nivel: 2 } } };
    expect(estados(datos, 'Dobles')).toEqual(['sale', 'practica', 'descubrir', 'descubrir', 'descubrir']);
    expect(haJugado(guardado(datos))).toBe(true);
  });

  it('los niveles que pasó antes de guardar el dominio también le salen', () => {
    expect(estados({ progreso: { Dobles: { nivel: 4 } } }, 'Dobles')).toEqual(['sale', 'sale', 'sale', 'descubrir', 'descubrir']);
  });

  it('lo que respondió y el motor aún no ha contado ya se está practicando', () => {
    const recientes = [{ nivel: 1, correcto: true, tiempoMs: 900 }];
    const datos: Datos = { progreso: { Dobles: { nivel: 1, recientes } } };
    expect(estados(datos, 'Dobles')[0]).toBe('practica');
    expect(haJugado(guardado(datos))).toBe(true);

    // Con otro rango que practica lo mismo.
    const diario = [dia(HOY, practica('SumasHasta50', 2, 3, 2))];
    expect(estados({ diario, elegidos: { SumasHasta: 'SumasHasta100' } }, 'SumasHasta')[1]).toBe('practica');
  });

  it('de sumas y restas enseña el rango elegido, y resume los demás', () => {
    const datos: Datos = {
      elegidos: { SumasHasta: 'SumasHasta20' },
      progreso: { SumasHasta10: { nivel: 5 }, SumasHasta20: { nivel: 3 }, SumasHasta100: { nivel: 1 } },
      dominio: [dominio('SumasHasta10', 5, 0.97)],
    };
    expect(fila(datos, 'SumasHasta')).toMatchObject({
      titulo: 'Sumas hasta 20',
      otros: [
        { titulo: 'Sumas hasta 10', salen: 5 },
        { titulo: 'Sumas hasta 100', salen: 0 },
      ],
    });
  });

  it('la última vez es el día más reciente que se sepa', () => {
    const datos: Datos = { dominio: [dominio('Dobles', 1, 0.5), dominio('Dobles', 2, 0.5)], diario: [dia('2026-12-26', practica('Dobles', 1, 5, 5))] };
    expect(fila(datos, 'Dobles').pasos.map((p) => p.ultimoDia)).toEqual(['2026-12-26', '2026-12-20', null, null, null]);
  });

  it.each([
    ['2026-12-28', 'hoy'],
    ['2026-12-29', 'hoy'], // el reloj se ha corregido
    ['2026-12-27', 'ayer'],
    ['2026-12-22', 'hace 6 días'],
    ['2026-12-21', 'hace una semana'],
    ['2026-12-10', 'hace 2 semanas'],
    ['2026-10-01', 'hace más de dos meses'],
  ])('%s: %s', (cuando, texto) => expect(haceCuanto(cuando, HOY)).toBe(texto));
});
