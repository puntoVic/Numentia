import { ErrorApi } from '../../api/cliente';
import type { DispositivoDeLaCuenta, Entrada, TipoDispositivo } from '../../api/cuenta';
import { tieneEstado } from '../../api/cuenta';
import { haceCuanto } from '../../progreso/resumenPadres';
import type { Guia } from '../../pwa/instalacion';
import { dia } from '../comun/Tarjetas';

// Lo que se le dice al adulto cuando algo de la cuenta no sale. Siempre, qué puede hacer.

const SIN_INTERNET = 'No hay internet. Conéctate y vuelve a probar. Mientras, se puede jugar.';
const NO_RESPONDE = 'No hemos podido conectar. Vuelve a probar en un momento. Mientras, se puede jugar.';
const NO_SE_ENTIENDE = 'En tu cuenta hay algo de una versión más nueva de Numentia. Con internet, cierra la app, ábrela otra vez y vuelve a probar.';
const SESION_CERRADA = 'La sesión de este dispositivo ya no vale. Vuelve a entrar con tu correo.';

/** En general, para todo lo que se pide a la cuenta. */
export function porQueNo(error: unknown): string {
  if (!(error instanceof ErrorApi)) {
    return NO_SE_ENTIENDE;
  }
  if (tieneEstado(error, 401)) {
    return SESION_CERRADA;
  }
  return globalThis.navigator?.onLine === false ? SIN_INTERNET : NO_RESPONDE;
}

export function alPedirElCodigo(error: unknown): string {
  if (tieneEstado(error, 400)) {
    return 'Ese correo no parece completo. Revísalo.';
  }
  if (tieneEstado(error, 429)) {
    return `Ya has pedido varios códigos. Podrás pedir otro ${dentroDe(numero(error, 'esperaSegundos'))}.`;
  }
  if (tieneEstado(error, 503)) {
    return 'Ahora mismo no podemos mandar correos. Vuelve a probar más tarde.';
  }
  return porQueNo(error);
}

export function alComprobarElCodigo(error: unknown): string {
  if (!tieneEstado(error, 422)) {
    return porQueNo(error);
  }
  const quedan = numero(error, 'intentosQueQuedan');
  switch ((error as ErrorApi).detalle.motivo) {
    case 'Equivocado':
      return `Ese no es. ${quedan === 1 ? 'Te queda 1 intento' : `Te quedan ${quedan} intentos`}.`;
    case 'Agotado':
      return 'Demasiados intentos. Pide otro código.';
    default:
      return 'Ese código ya no vale. Pide otro.';
  }
}

const numero = (error: unknown, cual: string): number => {
  const valor = error instanceof ErrorApi ? error.detalle[cual] : undefined;
  return typeof valor === 'number' ? valor : 0;
};

/** Redondeado hacia arriba: si dice cinco minutos, a los cinco se puede. */
export function dentroDe(segundos: number): string {
  const minutos = Math.max(1, Math.ceil(segundos / 60));
  if (minutos < 60) {
    return minutos === 1 ? 'dentro de un minuto' : `dentro de ${minutos} minutos`;
  }
  const horas = Math.ceil(minutos / 60);
  return horas === 1 ? 'dentro de una hora' : `dentro de ${horas} horas`;
}

/** «hace 5 minutos», «hoy a las 9:15», «ayer a las 18:40», «el 28 de diciembre de 2026». */
export function cuando(fecha: string, ahora = new Date()): string {
  const momento = new Date(fecha);
  const minutos = Math.floor((ahora.getTime() - momento.getTime()) / 60_000);
  if (minutos < 1) {
    return 'ahora mismo';
  }
  if (minutos < 60) {
    return minutos === 1 ? 'hace 1 minuto' : `hace ${minutos} minutos`;
  }
  const cual = haceCuanto(diaLocal(momento), diaLocal(ahora));
  const hora = momento.toLocaleTimeString('es', { hour: 'numeric', minute: '2-digit' });
  return cual === 'hoy' || cual === 'ayer' ? `${cual} a las ${hora}` : `el ${dia(fecha)}`;
}

const diaLocal = (fecha: Date): string =>
  [fecha.getFullYear(), fecha.getMonth() + 1, fecha.getDate()].map((n) => String(n).padStart(2, '0')).join('-');

// ── Los dispositivos ──

const TIPOS: Record<TipoDispositivo, string> = {
  Android: 'Android',
  IPhone: 'iPhone',
  IPad: 'iPad',
  Computadora: 'Computadora',
  Otro: 'Otro dispositivo',
};

/** El servidor apunta los días que se usa, no las horas. */
export function describir({ tipo, vistoEn, esEste }: DispositivoDeLaCuenta, ahora = new Date()): { nombre: string; detalle: string } {
  const visto = haceCuanto(diaLocal(new Date(vistoEn)), diaLocal(ahora));
  const conMayuscula = visto.charAt(0).toUpperCase() + visto.slice(1);
  return esEste ? { nombre: 'Este dispositivo', detalle: `${TIPOS[tipo] ?? TIPOS.Otro} · ${visto}` } : { nombre: TIPOS[tipo] ?? TIPOS.Otro, detalle: conMayuscula };
}

const POR_GUIA: Record<Guia, Entrada['dispositivo']> = {
  android: 'Android',
  samsung: 'Android',
  iphone: 'IPhone',
  ipad: 'IPad',
  computadora: 'Computadora',
};

export const tipoDe = (guia: Guia): TipoDispositivo => POR_GUIA[guia];

// ── El formulario ──

export const pareceUnCorreo = (correo: string): boolean => /^\S+@\S+\.\S+$/.test(correo);

/** «Bip», «Bip y Nube», «Bip, Nube y Zum». */
export const juntar = (nombres: readonly string[]): string =>
  nombres.length < 2 ? (nombres[0] ?? '') : `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`;
