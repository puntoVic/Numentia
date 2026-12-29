import { infoVelocidad, type Velocidad } from '../juego/fugaz';
import { type Juego, JUEGO_FUGAZ, JUEGOS, MISION } from './retos';

// El catálogo de pegatinas: cuáles hay y cómo se consiguen. Los dibujos están en pantallas/album/Pegatina.tsx.

export type IdPegatina =
  | 'satelite'
  | 'cohete'
  | 'estacion'
  | 'dosLunas'
  | 'estrellasGemelas'
  | 'astronautas'
  | 'marte'
  | 'saturno'
  | 'galaxia'
  | 'meteorito'
  | 'cometa'
  | 'neptuno'
  | 'constelacion'
  | 'eclipse'
  | 'nebulosa'
  | 'urano'
  | 'pluton'
  | 'libra'
  | 'osaMenor'
  | 'osaMayor'
  | 'giganteRoja'
  | 'antena'
  | 'vehiculoLunar'
  | 'robot'
  | 'estrellaFugaz'
  | 'venus'
  | 'tierra'
  | 'jupiter'
  | 'bandera'
  | 'explorador'
  | 'baseLunar'
  | 'sol'
  | 'luna'
  | 'telescopio'
  | 'platillo';

/** Se premia aprender, atreverse y volver. Nunca la velocidad al responder ni la suerte. */
export type Condicion =
  | { tipo: 'nivel'; juego: Juego; nivel: number }
  | { tipo: 'partidaFugaz' }
  | { tipo: 'planeta'; planeta: Velocidad }
  | { tipo: 'misiones'; misiones: number }
  | { tipo: 'dias'; dias: number };

export interface InfoPegatina {
  id: IdPegatina;
  nombre: string;
  condicion: Condicion;
}

export interface FamiliaPegatinas {
  titulo: string;
  color: string;
  pegatinas: readonly InfoPegatina[];
}

/** De 5 sumas, las que hay que acertar para que la partida de «Números fugaces» cuente como récord. */
export const SUMAS_PARA_RECORD_FUGAZ = 4;

const porNivel = (juego: Juego, nombres: readonly (readonly [IdPegatina, string, number])[]): InfoPegatina[] =>
  nombres.map(([id, nombre, nivel]) => ({ id, nombre, condicion: { tipo: 'nivel', juego, nivel } }));

export const ALBUM: readonly FamiliaPegatinas[] = [
  {
    titulo: JUEGOS.AmigosDel10.titulo,
    color: JUEGOS.AmigosDel10.color,
    pegatinas: porNivel('AmigosDel10', [
      ['satelite', 'Satélite', 2],
      ['cohete', 'Cohete', 3],
      ['estacion', 'Estación espacial', 5],
    ]),
  },
  {
    titulo: JUEGOS.Dobles.titulo,
    color: JUEGOS.Dobles.color,
    pegatinas: porNivel('Dobles', [
      ['dosLunas', 'Dos lunas', 2],
      ['estrellasGemelas', 'Estrellas gemelas', 3],
      ['astronautas', 'Astronautas', 5],
    ]),
  },
  {
    titulo: 'Sumas',
    color: JUEGOS.SumasHasta.color,
    pegatinas: porNivel('SumasHasta', [
      ['marte', 'Marte', 2],
      ['saturno', 'Saturno', 3],
      ['galaxia', 'Galaxia', 5],
    ]),
  },
  {
    titulo: 'Restas',
    color: JUEGOS.RestasHasta.color,
    pegatinas: porNivel('RestasHasta', [
      ['meteorito', 'Meteorito', 2],
      ['cometa', 'Cometa', 3],
      ['neptuno', 'Neptuno', 5],
    ]),
  },
  {
    titulo: JUEGOS.PuntosRelampago.titulo,
    color: JUEGOS.PuntosRelampago.color,
    pegatinas: porNivel('PuntosRelampago', [
      ['constelacion', 'Constelación', 2],
      ['eclipse', 'Eclipse', 3],
      ['nebulosa', 'Nebulosa', 5],
    ]),
  },
  {
    titulo: JUEGOS.Balanza.titulo,
    color: JUEGOS.Balanza.color,
    pegatinas: porNivel('Balanza', [
      ['urano', 'Urano', 2],
      ['pluton', 'Plutón y Caronte', 3],
      ['libra', 'Libra', 5],
    ]),
  },
  {
    titulo: JUEGOS.Duelo.titulo,
    color: JUEGOS.Duelo.color,
    pegatinas: porNivel('Duelo', [
      ['osaMenor', 'Osa Menor', 2],
      ['osaMayor', 'Osa Mayor', 3],
      ['giganteRoja', 'Gigante roja', 5],
    ]),
  },
  {
    titulo: JUEGOS.Maquina.titulo,
    color: JUEGOS.Maquina.color,
    pegatinas: porNivel('Maquina', [
      ['antena', 'Antena', 2],
      ['vehiculoLunar', 'Vehículo lunar', 3],
      ['robot', 'Robot', 5],
    ]),
  },
  {
    titulo: 'Misiones',
    color: MISION.color,
    pegatinas: [
      { id: 'bandera', nombre: 'Bandera', condicion: { tipo: 'misiones', misiones: 1 } },
      { id: 'explorador', nombre: 'Explorador', condicion: { tipo: 'misiones', misiones: 5 } },
      { id: 'baseLunar', nombre: 'Base lunar', condicion: { tipo: 'misiones', misiones: 15 } },
    ],
  },
  {
    titulo: JUEGO_FUGAZ.titulo,
    color: JUEGO_FUGAZ.color,
    pegatinas: [
      { id: 'estrellaFugaz', nombre: 'Estrella fugaz', condicion: { tipo: 'partidaFugaz' } },
      { id: 'venus', nombre: 'Venus', condicion: { tipo: 'planeta', planeta: 'venus' } },
      { id: 'tierra', nombre: 'Tierra', condicion: { tipo: 'planeta', planeta: 'tierra' } },
      { id: 'jupiter', nombre: 'Júpiter', condicion: { tipo: 'planeta', planeta: 'jupiter' } },
    ],
  },
  {
    titulo: 'Días de juego',
    color: '#23264A',
    pegatinas: [
      { id: 'sol', nombre: 'Sol', condicion: { tipo: 'dias', dias: 1 } },
      { id: 'luna', nombre: 'Luna', condicion: { tipo: 'dias', dias: 3 } },
      { id: 'telescopio', nombre: 'Telescopio', condicion: { tipo: 'dias', dias: 7 } },
      { id: 'platillo', nombre: 'Platillo volante', condicion: { tipo: 'dias', dias: 15 } },
    ],
  },
];

export const PEGATINAS: readonly InfoPegatina[] = ALBUM.flatMap((f) => f.pegatinas);

export function infoPegatina(id: IdPegatina): InfoPegatina {
  const info = PEGATINAS.find((p) => p.id === id);
  if (!info) {
    throw new Error(`Pegatina desconocida: ${id}`);
  }
  return info;
}

/** Lo que hay que hacer, en pocas palabras: se lee debajo de cada pegatina que falta. */
export function comoSeConsigue(condicion: Condicion): string {
  switch (condicion.tipo) {
    case 'nivel':
      return `Llega al nivel ${condicion.nivel}`;
    case 'partidaFugaz':
      return 'Termina una partida';
    case 'planeta':
      return `Acierta ${SUMAS_PARA_RECORD_FUGAZ} con ${infoVelocidad(condicion.planeta).nombre}`;
    case 'misiones':
      return condicion.misiones === 1 ? 'Termina una misión' : `Termina ${condicion.misiones} misiones`;
    case 'dias':
      return condicion.dias === 1 ? 'Juega un día' : `Juega ${condicion.dias} días`;
  }
}
