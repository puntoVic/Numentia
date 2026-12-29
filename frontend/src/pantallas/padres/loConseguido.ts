import { conseguidas, type Recompensas } from '../../progreso/recompensas';

/** Para saber quién es quién antes de quitar a alguien o de recuperar una copia. */
export function loConseguido(recompensas: Recompensas): string {
  const { total: dias } = recompensas.dias;
  if (dias === 0) {
    return 'Todavía no ha terminado ninguna partida';
  }
  const pegatinas = conseguidas(recompensas).length;
  return `${pegatinas} ${pegatinas === 1 ? 'pegatina' : 'pegatinas'} · ${dias} ${dias === 1 ? 'día' : 'días'} de juego`;
}
