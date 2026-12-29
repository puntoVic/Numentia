import { type CSSProperties, type ReactNode, useCallback, useState } from 'react';
import { conDigito } from '../../juego/juego';
import { useTecladoFisico } from '../../juego/useTecladoFisico';
import { Cabecera } from '../comun/Cabecera';
import { Teclado } from '../juego/Teclado';
import { numeroParaEntrar } from './numeroEnPalabras';
import css from './PuertaPadres.module.css';

const CIFRAS = 4;

interface Props {
  titulo?: string;
  orden?: string;
  volver?: string;
  /** Un enlace debajo, para lo que se puede hacer sin entrar. */
  pie?: { texto: ReactNode; onClick: () => void } | undefined;
  onEntrar: () => void;
  onSalir: () => void;
}

/**
 * Se pide cada vez que se entra, y otra vez para lo que no se puede deshacer. Si se equivoca sale otro número, para que
 * no se acierte probando.
 */
export function PuertaPadres({
  titulo = 'Para padres',
  orden = 'Para entrar, escribe este número con cifras:',
  volver,
  pie,
  onEntrar,
  onSalir,
}: Props) {
  const [numero, setNumero] = useState(() => numeroParaEntrar());
  const [entrada, setEntrada] = useState('');
  const [fallo, setFallo] = useState(false);

  const teclear = useCallback((digito: number) => {
    setFallo(false);
    setEntrada((e) => conDigito(e, digito, CIFRAS));
  }, []);
  const borrar = useCallback(() => setEntrada((e) => e.slice(0, -1)), []);
  const comprobar = useCallback(() => {
    if (entrada === numero.cifras) {
      onEntrar();
    } else if (entrada !== '') {
      setNumero(numeroParaEntrar());
      setEntrada('');
      setFallo(true);
    }
  }, [entrada, numero, onEntrar]);

  useTecladoFisico(teclear, borrar, comprobar);

  return (
    <main className={`${css.pantalla} ${pie ? css.conPie : ''}`} style={{ '--color': 'var(--tinta)' } as CSSProperties}>
      <Cabecera onSalir={onSalir} volver={volver}>
        {titulo}
      </Cabecera>
      <section className={css.puerta}>
        <p className={css.orden}>{fallo ? 'No es ese. Prueba con este otro:' : orden}</p>
        <p className={css.numero}>{numero.palabras}</p>
        <output className={`${css.visor} ${fallo ? css.fallo : ''}`} aria-label="Lo que has escrito">
          {entrada}
        </output>
        <Teclado clase={css.teclado} entrada={entrada} bloqueado={false} onDigito={teclear} onBorrar={borrar} onComprobar={comprobar} />
      </section>
      {pie && (
        <button className={css.pie} onClick={pie.onClick}>
          {pie.texto}
        </button>
      )}
    </main>
  );
}
