import type { TipoReto } from '../api/contratos';

export interface InfoReto {
  id: TipoReto;
  titulo: string;
  ejemplo: string;
  /** Con contraste ≥ 3:1 sobre blanco, para poder usarlo también en texto grande. */
  color: string;
}

export const RETOS: readonly InfoReto[] = [
  { id: 'AmigosDel10', titulo: 'Amigos del 10', ejemplo: '7 + ? = 10', color: '#E0601B' },
  { id: 'Dobles', titulo: 'Dobles', ejemplo: '6 + 6', color: '#6A4CF0' },
  { id: 'SumasHasta10', titulo: 'Sumas hasta 10', ejemplo: '4 + 3', color: '#138A55' },
  { id: 'SumasHasta20', titulo: 'Sumas hasta 20', ejemplo: '8 + 5', color: '#1273D4' },
  { id: 'RestasHasta10', titulo: 'Restas hasta 10', ejemplo: '9 − 4', color: '#D42F66' },
  { id: 'RestasHasta20', titulo: 'Restas hasta 20', ejemplo: '14 − 6', color: '#A86F00' },
];

export function infoReto(id: TipoReto): InfoReto {
  const info = RETOS.find((r) => r.id === id);
  if (!info) {
    throw new Error(`Reto desconocido: ${id}`);
  }
  return info;
}

/** Color del modo «Números fugaces»: distinto de los seis retos y con contraste ≥ 3:1 sobre blanco. */
export const COLOR_FUGAZ = '#0A7C8C';
