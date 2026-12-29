import { useCallback, useEffect, useState } from 'react';
import { explicar, faseDe, montar } from '../../juego/balanza';
import { conDigito, PAUSA_PARA_MIRAR_MS, type ProblemaEnCola, type Respuesta } from '../../juego/juego';
import { sonarAcierto, sonarFallo } from '../../juego/sonidos';
import type { PartidaEnCurso } from '../../juego/usePartida';
import { useTecladoFisico } from '../../juego/useTecladoFisico';
import { cifrasMaximas } from '../../progreso/retos';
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
    <PantallaReto reto="Balanza" espera="Preparando la balanza" claseCuerpo={css.cuerpo} onSalir={onSalir} onTerminar={onTerminar}>
      {(partida, actual) => <EjercicioBalanza partida={partida} problema={actual} />}
    </PantallaReto>
  );
}

/** Uno nuevo en cada ejercicio: el segundo intento empieza vacío. */
export function EjercicioBalanza({ partida, problema }: { partida: PartidaEnCurso; problema: ProblemaEnCola }) {
  const { estado, siguiente } = partida;
  const { feedback, respuestas } = estado;
  const correcta = problema.respuestaCorrecta;
  const primera = feedback === 'ninguno' ? 0 : respuestas[respuestas.length - 1]!.dada;

  const [entradaSegunda, setEntradaSegunda] = useState('');
  const [segunda, setSegunda] = useState<number | null>(null);
  const fase = faseDe(feedback, segunda, correcta);
  const otraVez = fase === 'otraVez';
  const aLaSegunda = fase === 'acierto' && feedback === 'fallo';

  // A la primera, el paso al siguiente lo da la partida. A la segunda, para ella sigue siendo un fallo.
  useEffect(() => {
    if (!aLaSegunda) {
      return;
    }
    const temporizador = setTimeout(siguiente, PAUSA_PARA_MIRAR_MS);
    return () => clearTimeout(temporizador);
  }, [aLaSegunda, siguiente]);

  const comprobarSegunda = useCallback(() => {
    if (entradaSegunda !== '') {
      (Number(entradaSegunda) === correcta ? sonarAcierto : sonarFallo)();
      setSegunda(Number(entradaSegunda));
    }
  }, [entradaSegunda, correcta]);

  const teclearSegunda = useCallback((digito: number) => setEntradaSegunda((e) => conDigito(e, digito, cifrasMaximas('Balanza'))), []);
  const borrarSegunda = useCallback(() => setEntradaSegunda((e) => e.slice(0, -1)), []);

  const entrada = otraVez ? entradaSegunda : estado.entrada;
  const onDigito = otraVez ? teclearSegunda : partida.teclear;
  const onBorrar = otraVez ? borrarSegunda : partida.borrar;
  const onComprobar = otraVez ? comprobarSegunda : partida.comprobar;
  useTecladoFisico(onDigito, onBorrar, fase === 'ayuda' ? siguiente : onComprobar);

  const balanza = montar(problema);
  const explicacion = fase === 'ayuda' ? explicar(balanza) : null;
  const mensaje = {
    pregunta: 'Haz que pesen igual',
    otraVez: `${primera > correcta ? 'Pesa de más' : 'Pesa de menos'}. ¡Prueba otra vez!`,
    acierto: aLaSegunda ? '¡Ahora sí! Pesan igual' : felicitacion(respuestas.length),
    ayuda: explicacion?.mensaje,
  }[fase];

  return (
    <>
      <div className={`${juego.zonaProblema} ${css.zona}`}>
        <p
          className={`${juego.mensaje} ${css.mensaje} ${fase === 'acierto' ? juego.mensajeAcierto : otraVez ? juego.mensajeFallo : ''}`}
          aria-live="polite"
        >
          {mensaje}
        </p>

        <Balanza balanza={balanza} fase={fase} entrada={entrada} primera={primera} explicacion={explicacion} apoyo={problema.apoyo} />

        <div className={css.pie}>
          {explicacion && (
            <AyudaVisual
              ayuda={{ marcos: [], pasos: explicacion.pasos, resaltar: null, descripcion: explicacion.mensaje }}
              onSeguir={siguiente}
            />
          )}
        </div>
      </div>

      <Teclado
        entrada={entrada}
        bloqueado={fase === 'acierto' || fase === 'ayuda'}
        onDigito={onDigito}
        onBorrar={onBorrar}
        onComprobar={onComprobar}
      />
    </>
  );
}
