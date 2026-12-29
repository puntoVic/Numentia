import { explicar, montar } from '../../juego/balanza';
import type { ProblemaEnCola, Respuesta } from '../../juego/juego';
import type { PartidaEnCurso } from '../../juego/usePartida';
import { useSegundoIntento } from '../../juego/useSegundoIntento';
import { AyudaVisual } from '../juego/AyudaVisual';
import { felicitacion } from '../juego/felicitaciones';
import juego from '../juego/PantallaJuego.module.css';
import { PantallaReto } from '../juego/PantallaReto';
import { Teclado } from '../juego/Teclado';
import { Balanza } from './Balanza';
import css from './PantallaBalanza.module.css';

interface Props {
  onSalir: () => void;
  onTerminar: (respuestas: readonly Respuesta[]) => void;
}

/** «La balanza»: un reto como los demás, con dos platos que hay que igualar y un segundo intento. */
export function PantallaBalanza({ onSalir, onTerminar }: Props) {
  return (
    <PantallaReto reto="Balanza" espera="Preparando la balanza" claseCuerpo={juego.tecladoEstrecho} onSalir={onSalir} onTerminar={onTerminar}>
      {(partida, actual) => <EjercicioBalanza partida={partida} problema={actual} />}
    </PantallaReto>
  );
}

export function EjercicioBalanza({ partida, problema }: { partida: PartidaEnCurso; problema: ProblemaEnCola }) {
  const { fase, primera, aLaSegunda, teclado } = useSegundoIntento(partida, problema);
  const balanza = montar(problema);
  const explicacion = fase === 'ayuda' ? explicar(balanza) : null;
  const mensaje = {
    pregunta: 'Haz que pesen igual',
    otraVez: `${primera > problema.respuestaCorrecta ? 'Pesa de más' : 'Pesa de menos'}. ¡Prueba otra vez!`,
    acierto: aLaSegunda ? '¡Ahora sí! Pesan igual' : felicitacion(partida.estado.respuestas.length),
    ayuda: explicacion?.mensaje,
  }[fase];

  return (
    <>
      <div className={`${juego.zonaProblema} ${css.zona}`}>
        <p
          className={`${juego.mensaje} ${css.mensaje} ${fase === 'acierto' ? juego.mensajeAcierto : fase === 'otraVez' ? juego.mensajeFallo : ''}`}
          aria-live="polite"
        >
          {mensaje}
        </p>

        <Balanza balanza={balanza} fase={fase} entrada={teclado.entrada} primera={primera} explicacion={explicacion} apoyo={problema.apoyo} />

        <div className={css.pie}>
          {explicacion && (
            <AyudaVisual
              ayuda={{ marcos: [], pasos: explicacion.pasos, resaltar: null, descripcion: explicacion.mensaje }}
              onSeguir={partida.siguiente}
            />
          )}
        </div>
      </div>

      <Teclado {...teclado} />
    </>
  );
}
