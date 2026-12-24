import { describe, expect, it } from 'vitest';
import { comoSeConsigue, type IdPegatina, infoPegatina, PEGATINAS } from './pegatinas';
import { anotarNivel, conseguidas, marcarVistas, misionHecha, type Recompensas, SIN_RECOMPENSAS, sinVer, terminarFugaz, terminarMision, terminarReto } from './recompensas';

const HOY = '2026-12-23';
const bien = (n: number) => Array<boolean>(n).fill(true);
const venus = (cantidad: number) => ({ cantidad, velocidad: 'venus' as const });

describe('catálogo', () => {
  it('tiene 23 pegatinas distintas y todas dicen cómo se consiguen', () => {
    expect(new Set(PEGATINAS.map((p) => p.id)).size).toBe(23);
    expect(new Set(PEGATINAS.map((p) => p.nombre)).size).toBe(23);
    expect(PEGATINAS.every((p) => comoSeConsigue(p.condicion) !== '')).toBe(true);
  });

  it.each<[IdPegatina, string]>([
    ['cohete', 'Llega al nivel 3'],
    ['estrellaFugaz', 'Termina una partida'],
    ['jupiter', 'Acierta 4 con Júpiter'],
    ['bandera', 'Termina una misión'],
    ['explorador', 'Termina 5 misiones'],
    ['sol', 'Juega un día'],
    ['luna', 'Juega 3 días'],
  ])('%s: %s', (id, texto) => expect(comoSeConsigue(infoPegatina(id).condicion)).toBe(texto));
});

describe('récord de aciertos seguidos', () => {
  it('la primera partida pone la marca, sin anunciar un récord', () => {
    const fin = terminarReto(SIN_RECOMPENSAS, 'Dobles', [true, true, false, true], HOY);

    expect(fin.seguidos).toBe(2);
    expect(fin.record).toEqual({ valor: 2, nuevo: false });
    expect(fin.recompensas.rachas.Dobles).toEqual({ actual: 1, record: 2 });
  });

  it('la racha continúa en la partida siguiente', () => {
    const primera = terminarReto(SIN_RECOMPENSAS, 'Dobles', [false, ...bien(7)], HOY).recompensas;
    const fin = terminarReto(primera, 'Dobles', bien(10), HOY);

    expect(fin.seguidos).toBe(17);
    expect(fin.record).toEqual({ valor: 17, nuevo: true });
  });

  it('un fallo corta la racha, pero no toca el récord', () => {
    const conRecord = terminarReto(SIN_RECOMPENSAS, 'Dobles', bien(10), HOY).recompensas;
    const fin = terminarReto(conRecord, 'Dobles', [false, ...bien(4), false], HOY);

    expect(fin.seguidos).toBe(4);
    expect(fin.record).toEqual({ valor: 10, nuevo: false });
    expect(fin.recompensas.rachas.Dobles).toEqual({ actual: 0, record: 10 });
  });

  it('igualar el récord no es superarlo', () => {
    const r: Recompensas = { ...SIN_RECOMPENSAS, rachas: { Dobles: { actual: 0, record: 5 } } };
    expect(terminarReto(r, 'Dobles', bien(5), HOY).record).toEqual({ valor: 5, nuevo: false });
  });

  it('cada reto tiene el suyo, también dentro de las sumas', () => {
    const r = terminarReto(SIN_RECOMPENSAS, 'SumasHasta10', bien(10), HOY).recompensas;
    expect(terminarReto(r, 'SumasHasta1000', bien(3), HOY).record).toEqual({ valor: 3, nuevo: false });
  });
});

describe('récord de «Números fugaces»', () => {
  it('cuenta con 4 de 5 sumas bien, y no con 3', () => {
    expect(terminarFugaz(SIN_RECOMPENSAS, venus(6), 3, HOY).record).toBeNull();
    expect(terminarFugaz(SIN_RECOMPENSAS, venus(6), 4, HOY).record).toEqual({ valor: 6, nuevo: false });
  });

  it('solo mejora con más números en el mismo planeta', () => {
    const r = terminarFugaz(SIN_RECOMPENSAS, venus(5), 5, HOY).recompensas;

    expect(terminarFugaz(r, venus(5), 5, HOY).record).toEqual({ valor: 5, nuevo: false });
    expect(terminarFugaz(r, venus(3), 5, HOY).record).toEqual({ valor: 5, nuevo: false });
    expect(terminarFugaz(r, venus(7), 2, HOY).record).toEqual({ valor: 5, nuevo: false });
    expect(terminarFugaz(r, venus(7), 4, HOY).record).toEqual({ valor: 7, nuevo: true });
    expect(terminarFugaz(r, { cantidad: 2, velocidad: 'jupiter' }, 4, HOY).record).toEqual({ valor: 2, nuevo: false });
  });
});

describe('misión de hoy', () => {
  it('queda hecha hasta el día siguiente', () => {
    const r = terminarMision(SIN_RECOMPENSAS, HOY);

    expect(misionHecha(SIN_RECOMPENSAS, HOY)).toBe(false);
    expect(misionHecha(r, HOY)).toBe(true);
    expect(misionHecha(r, '2026-12-24')).toBe(false);
  });

  it('cuenta una al día, sin que tengan que ser seguidas, y también el día de juego', () => {
    let r = terminarMision(terminarMision(SIN_RECOMPENSAS, HOY), HOY);
    expect([r.misiones.total, r.dias.total]).toEqual([1, 1]);
    expect(conseguidas(r)).toEqual(['bandera', 'sol']);

    for (const dia of ['2026-12-26', '2026-12-27', '2027-01-08', '2027-02-01']) {
      r = terminarMision(r, dia);
    }
    expect(conseguidas(r)).toEqual(['bandera', 'explorador', 'sol', 'luna']);
  });

  it('no toca los récords de aciertos seguidos', () => {
    const r = terminarReto(SIN_RECOMPENSAS, 'Dobles', bien(5), HOY).recompensas;
    expect(terminarMision(r, HOY).rachas).toEqual(r.rachas);
  });
});

describe('pegatinas', () => {
  it('quien empieza no tiene ninguna', () => expect(conseguidas(SIN_RECOMPENSAS)).toEqual([]));

  it('subir varios niveles de golpe da todas las que tocan', () => {
    const r = anotarNivel(SIN_RECOMPENSAS, 'AmigosDel10', 4);
    expect(conseguidas(r)).toEqual(['satelite', 'cohete']);
  });

  it('bajar de nivel no quita ninguna', () => {
    const r = anotarNivel(anotarNivel(SIN_RECOMPENSAS, 'Dobles', 5), 'Dobles', 1);
    expect(conseguidas(r)).toEqual(['dosLunas', 'estrellasGemelas', 'astronautas']);
  });

  it('en sumas y restas vale el nivel más alto de cualquier rango', () => {
    let r = anotarNivel(SIN_RECOMPENSAS, 'SumasHasta10', 2);
    r = anotarNivel(r, 'SumasHasta500', 3);
    r = anotarNivel(r, 'RestasHasta20', 2);
    expect(conseguidas(r)).toEqual(['marte', 'saturno', 'meteorito']);
  });

  it('terminar una partida fugaz da la estrella, y acertar 4 sumas, además, el planeta', () => {
    expect(conseguidas(terminarFugaz(SIN_RECOMPENSAS, venus(3), 0, HOY).recompensas)).toEqual(['estrellaFugaz', 'sol']);
    expect(conseguidas(terminarFugaz(SIN_RECOMPENSAS, venus(3), 4, HOY).recompensas)).toEqual(['estrellaFugaz', 'venus', 'sol']);
  });

  it('los días cuentan una vez cada uno y no hace falta que sean seguidos', () => {
    const jugar = (r: Recompensas, dia: string) => terminarReto(r, 'Dobles', [false], dia).recompensas;
    let r = jugar(jugar(SIN_RECOMPENSAS, '2026-12-23'), '2026-12-23');
    expect(r.dias.total).toBe(1);

    r = jugar(jugar(r, '2026-12-28'), '2027-01-15');
    expect(r.dias.total).toBe(3);
    expect(conseguidas(r)).toEqual(['sol', 'luna']);
  });

  it('una pegatina es nueva hasta que se enseña', () => {
    let r = anotarNivel(SIN_RECOMPENSAS, 'Dobles', 2);
    expect(sinVer(r)).toEqual(['dosLunas']);

    r = marcarVistas(marcarVistas(r, ['dosLunas']), ['dosLunas']);
    expect(r.vistas).toEqual(['dosLunas']);
    expect(sinVer(r)).toEqual([]);
    expect(sinVer(anotarNivel(r, 'Dobles', 3))).toEqual(['estrellasGemelas']);
  });
});
