import type { ProblemaEnCola, Respuesta } from '../../juego/juego';
import { caminoDe, explicarMaquina, montarMaquina, preguntaDe, queHace } from '../../juego/maquina';
import type { PartidaEnCurso } from '../../juego/usePartida';
import { useSegundoIntento } from '../../juego/useSegundoIntento';
import juego from '../juego/PantallaJuego.module.css';
import { PantallaReto } from '../juego/PantallaReto';
import { Seguir } from '../juego/Seguir';
import { Teclado } from '../juego/Teclado';
import { DosFilas, FilaDeNumeros } from './Camino';
import { Maquina } from './Maquina';
import css from './PantallaMaquina.module.css';

interface Props {
  onSalir: () => void;
  onTerminar: (respuestas: readonly Respuesta[]) => void;
}

/** «La máquina misteriosa»: un reto como los demás, pero la cuenta no se ve. Hay que descubrirla con unos ejemplos. */
export function PantallaMaquina({ onSalir, onTerminar }: Props) {
  return (
    <PantallaReto reto="Maquina" espera="Preparando la máquina" claseCuerpo={juego.tecladoEstrecho} onSalir={onSalir} onTerminar={onTerminar}>
      {(partida, actual) => <EjercicioMaquina partida={partida} problema={actual} />}
    </PantallaReto>
  );
}

/** Tras el primer fallo la máquina se abre: así se distingue no ver la regla de equivocarse al hacer la cuenta. */
export function EjercicioMaquina({ partida, problema }: { partida: PartidaEnCurso; problema: ProblemaEnCola }) {
  const { fase, primera, aLaSegunda, teclado } = useSegundoIntento(partida, problema);
  const montaje = montarMaquina(problema);
  const hace = queHace(montaje.regla);
  const camino = caminoDe(montaje);
  const mensaje = {
    pregunta: preguntaDe(montaje),
    otraVez: `¡Casi! Esta máquina ${hace}. ${preguntaDe(montaje)}`,
    acierto: aLaSegunda ? '¡Ahora sí!' : `¡Descubierta! ${hace.charAt(0).toUpperCase()}${hace.slice(1)}`,
    ayuda: explicarMaquina(montaje),
  }[fase];

  return (
    <>
      <div className={`${juego.zonaProblema} ${css.zona}`}>
        <div className={`${css.dentro} ${fase === 'ayuda' ? css.conAyuda : ''}`}>
          <p className={`${css.mensaje} ${fase === 'acierto' ? juego.mensajeAcierto : ''}`} aria-live="polite">
            {mensaje}
          </p>

          <Maquina montaje={montaje} fase={fase} entrada={teclado.entrada} primera={primera} />

          {fase === 'ayuda' && (
            <div className={css.pie}>
              {camino ? <FilaDeNumeros camino={camino} /> : <DosFilas cuantos={montaje.pregunta.entra} />}
              <Seguir onClick={partida.siguiente} />
            </div>
          )}
        </div>
      </div>

      <Teclado {...teclado} />
    </>
  );
}
