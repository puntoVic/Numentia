import type { CSSProperties } from 'react';
import type { Incognita, Problema } from '../../api/contratos';
import type { Feedback } from '../../juego/juego';
import css from './PantallaJuego.module.css';

interface Props {
  problema: Problema;
  entrada: string;
  feedback: Feedback;
}

/** Se dibuja desde los números del problema (no desde el texto) para controlar la casilla de la incógnita. */
export function Enunciado({ problema, entrada, feedback }: Props) {
  const termino = (valor: number, posicion: Incognita) =>
    posicion === problema.incognita ? (
      <Casilla entrada={entrada} feedback={feedback} correcta={problema.respuestaCorrecta} />
    ) : (
      <span>{valor}</span>
    );

  // Con más cifras, letra más pequeña: «667 + 258 = 925» tiene que caber en una línea.
  const cifras = `${problema.a}${problema.b}${problema.resultado}`.length;

  return (
    <div className={css.enunciado} style={{ '--cifras': cifras } as CSSProperties}>
      {termino(problema.a, 'PrimerTermino')}
      <span className={css.signo}>{problema.operador === 'Suma' ? '+' : '−'}</span>
      {termino(problema.b, 'SegundoTermino')}
      <span className={css.signo}>=</span>
      {termino(problema.resultado, 'Resultado')}
    </div>
  );
}

function Casilla({ entrada, feedback, correcta }: { entrada: string; feedback: Feedback; correcta: number }) {
  if (feedback === 'fallo') {
    return <span className={`${css.casilla} ${css.casillaFallo}`}>{correcta}</span>;
  }
  if (feedback === 'acierto') {
    return <span className={`${css.casilla} ${css.casillaAcierto}`}>{entrada}</span>;
  }
  return (
    <span className={`${css.casilla} ${css.casillaActiva}`}>
      {entrada || <span className={css.cursor} />}
    </span>
  );
}
