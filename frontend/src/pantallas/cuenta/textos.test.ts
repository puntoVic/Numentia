import { describe, expect, it } from 'vitest';
import { ErrorApi } from '../../api/cliente';
import { alComprobarElCodigo, alPedirElCodigo, cuando, dentroDe, describir, juntar, pareceUnCorreo, porQueNo } from './textos';

const falla = (estado?: number, detalle = {}) => new ErrorApi('', estado, false, detalle);

describe('lo que se dice cuando algo no sale', () => {
  it('al pedir el código', () => {
    expect(alPedirElCodigo(falla(400))).toContain('no parece completo');
    expect(alPedirElCodigo(falla(429, { esperaSegundos: 61 }))).toBe('Ya has pedido varios códigos. Podrás pedir otro dentro de 2 minutos.');
    expect(alPedirElCodigo(falla(503))).toContain('mandar correos');
    expect(alPedirElCodigo(falla())).toContain('No hemos podido conectar');
  });

  it('al comprobarlo', () => {
    expect(alComprobarElCodigo(falla(422, { motivo: 'Equivocado', intentosQueQuedan: 4 }))).toBe('Ese no es. Te quedan 4 intentos.');
    expect(alComprobarElCodigo(falla(422, { motivo: 'Equivocado', intentosQueQuedan: 1 }))).toBe('Ese no es. Te queda 1 intento.');
    expect(alComprobarElCodigo(falla(422, { motivo: 'Agotado', intentosQueQuedan: 0 }))).toContain('Demasiados intentos');
    expect(alComprobarElCodigo(falla(422, { motivo: 'Caducado' }))).toContain('ya no vale');
    expect(alComprobarElCodigo(falla(500))).toContain('No hemos podido conectar');
  });

  it('con la sesión cerrada', () => {
    expect(porQueNo(falla(401))).toContain('Vuelve a entrar');
  });
});

describe('los tiempos', () => {
  it('lo que falta se redondea hacia arriba', () => {
    expect([0, 30, 60, 61, 3540, 3541, 3601, 80_000].map(dentroDe)).toEqual([
      'dentro de un minuto',
      'dentro de un minuto',
      'dentro de un minuto',
      'dentro de 2 minutos',
      'dentro de 59 minutos',
      'dentro de una hora',
      'dentro de 2 horas',
      'dentro de 23 horas',
    ]);
  });

  it('lo que pasó', () => {
    const ahora = new Date('2027-01-10T17:00:00');
    const hace = (fecha: string) => cuando(new Date(fecha).toISOString(), ahora);
    expect(hace('2027-01-10T16:59:30')).toBe('ahora mismo');
    expect(hace('2027-01-10T17:05:00')).toBe('ahora mismo'); // El reloj del servidor puede ir por delante.
    expect(hace('2027-01-10T16:58:30')).toBe('hace 1 minuto');
    expect(hace('2027-01-10T16:20:00')).toBe('hace 40 minutos');
    expect(hace('2027-01-10T09:15:00')).toMatch(/^hoy a las 9:15/);
    expect(hace('2027-01-09T18:40:00')).toMatch(/^ayer a las (18|6):40/);
    expect(hace('2026-12-28T18:40:00')).toBe('el 28 de diciembre de 2026');
  });

  it('los dispositivos dicen el último día que se usaron', () => {
    const ahora = new Date('2027-01-10T17:00:00');
    const vistoEn = new Date('2027-01-09T23:30:00').toISOString();
    expect(describir({ id: 'a', tipo: 'IPhone', vistoEn, esEste: false }, ahora)).toEqual({ nombre: 'iPhone', detalle: 'Ayer' });
    expect(describir({ id: 'a', tipo: 'Android', vistoEn, esEste: true }, ahora)).toEqual({ nombre: 'Este dispositivo', detalle: 'Android · ayer' });
  });
});

describe('lo que se escribe', () => {
  it('un correo a medias no vale', () => {
    expect(['a@b.com', 'uno.dos@tres.com.mx'].every(pareceUnCorreo)).toBe(true);
    expect(['', 'a', 'a@b', '@b.com', 'a@b.', 'a b@c.com'].some(pareceUnCorreo)).toBe(false);
  });

  it('junta los nombres', () => {
    expect([[], ['Bip'], ['Bip', 'Nube'], ['Bip', 'Nube', 'Zum']].map(juntar)).toEqual(['', 'Bip', 'Bip y Nube', 'Bip, Nube y Zum']);
  });
});
