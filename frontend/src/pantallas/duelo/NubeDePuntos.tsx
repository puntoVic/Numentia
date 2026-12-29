import type { Nube } from '../../juego/duelo';

/** Es decorativa: lo que hay en ella lo dice quien la usa. */
export const NubeDePuntos = ({ nube: { radio, puntos }, className }: { nube: Nube; className?: string }) => (
  <svg className={className} viewBox="0 0 100 100" aria-hidden="true">
    {puntos.map(([x, y], i) => (
      <circle key={i} cx={x} cy={y} r={radio} />
    ))}
  </svg>
);
