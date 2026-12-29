import type { CSSProperties, ReactNode } from 'react';
import type { NivelApoyo } from '../../api/contratos';
import { HUECOS_POR_MARCO, type Punto } from '../../juego/ayudas';
import { type Balanza as Pesada, describir, type Explicacion, inclinacion, numeroQueFalta, puntos } from '../../juego/balanza';
import type { Fase } from '../../juego/segundoIntento';
import { MarcoDiez } from '../juego/MarcoDiez';
import css from './Balanza.module.css';

/** Primero se nivela la balanza, y después llegan los puntos que cambian de número. */
const RETRASO_LLEGAN = { '--retraso': '500ms' } as CSSProperties;

interface Props {
  balanza: Pesada;
  fase: Fase;
  entrada: string;
  /** Lo que contestó la primera vez: es lo que pesa mientras lo intenta otra vez. */
  primera: number;
  explicacion: Explicacion | null;
  apoyo: NivelApoyo;
}

/** Los platos suben y bajan con el brazo, pero nunca se tuercen: los números se tienen que poder leer. */
export function Balanza({ balanza, fase, entrada, primera, explicacion, apoyo }: Props) {
  const { platos, hueco } = balanza;
  const falta = numeroQueFalta(balanza);
  const puesto = fase === 'pregunta' ? 0 : fase === 'otraVez' ? primera : falta;
  const grados = inclinacion(balanza, puesto);
  const conPuntos = explicacion !== null || apoyo !== 'Abstracto';
  const tenue = explicacion === null && apoyo === 'Semitransparente';

  const casilla = () => {
    // Al volver a teclear, lo que puso antes deja su sitio, pero sigue pesando hasta que compruebe.
    const mal = fase === 'ayuda' || (fase === 'otraVez' && entrada === '');
    const clase = fase === 'acierto' ? css.bien : mal ? css.mal : '';
    const texto = fase === 'acierto' || fase === 'ayuda' ? falta : entrada || (fase === 'otraVez' ? primera : <span className={css.cursor} />);
    return (
      <Grupo
        key="hueco"
        puntos={puntos(fase === 'ayuda' ? 'segundo' : 'primero', puesto)}
        conPuntos={conPuntos}
        clase={fase === 'otraVez' ? css.deMas : ''}
      >
        <span className={`${css.pesa} ${css.hueco} ${clase}`}>{texto}</span>
      </Grupo>
    );
  };

  const plato = (cual: 0 | 1) => (
    <div className={`${css.lado} ${cual === 1 ? css.derecho : ''}`}>
      <div className={css.carga}>
        {platos[cual].flatMap((numero, i) => [
          ...(i === 0
            ? []
            : [
                <span key="mas" className={css.mas}>
                  +
                </span>,
              ]),
          cual === hueco.plato && i === hueco.posicion ? (
            casilla()
          ) : (
            <Grupo
              key={i}
              puntos={(cual !== hueco.plato && explicacion?.puntos[i]) || puntos('primero', numero)}
              conPuntos={conPuntos}
            >
              <span className={css.pesa}>{numero}</span>
            </Grupo>
          ),
        ])}
      </div>
      <div className={css.plato} />
      <div className={css.poste} />
    </div>
  );

  return (
    <div
      className={`${css.balanza} ${grados === 0 ? css.nivelada : ''} ${tenue ? css.tenue : ''}`}
      style={{ '--giro': `${grados}deg`, '--baja': -Math.sin((grados * Math.PI) / 180) } as CSSProperties}
      role="img"
      aria-label={describir(balanza, grados)}
    >
      <div className={css.columna} />
      <div className={css.base} />
      <div className={css.brazo} />
      {plato(0)}
      <div className={css.centro}>
        <span className={css.igual}>=</span>
      </div>
      {plato(1)}
    </div>
  );
}

interface PropsGrupo {
  puntos: Punto[];
  conPuntos: boolean;
  clase?: string;
  children: ReactNode;
}

/** Un número con sus puntos encima. Sin ayuda, o con más de 10, el marco no se ve, pero guarda el sitio para que nada se mueva. */
function Grupo({ puntos: deEste, conPuntos, clase = '', children }: PropsGrupo) {
  return (
    <span className={`${css.grupo} ${clase}`}>
      <span className={`${css.marco} ${conPuntos && deEste.length <= HUECOS_POR_MARCO ? '' : css.oculto}`}>
        <MarcoDiez
          huecos={Array.from({ length: HUECOS_POR_MARCO }, (_, i) => {
            const punto = deEste[i] ?? 'vacio';
            return { punto, estilo: punto === 'segundo' ? RETRASO_LLEGAN : undefined };
          })}
        />
      </span>
      {children}
    </span>
  );
}
