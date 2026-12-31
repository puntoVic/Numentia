import type { ReactNode } from 'react';
import { enlaceDe, leerConexion, ninosConChoque } from '../../cuenta/conexionLocal';
import { loPendiente } from '../../cuenta/ninosDeLaCuenta';
import { sincronizar } from '../../cuenta/sincronizar';
import { leerNinos, NOMBRES } from '../../progreso/ninosLocal';
import css from './Cuenta.module.css';
import { deQuien } from './Estado';
import { useCarga } from './useCarga';
import type { Por } from './ZonaCuenta';

export interface PropsAvisos {
  onIr: (por: Por) => void;
}

/** En «Cómo va», lo que solo puede arreglar un adulto. Lo que se arregla solo no se cuenta aquí, sino en «Tu cuenta». */
export function AvisosDeLaCuenta({ onIr }: PropsAvisos) {
  // Lo último que se jugó puede estar guardándose ahora: hasta que no se intenta no se sabe si hay que elegir.
  useCarga(() => sincronizar(() => false));
  const conexion = leerConexion();

  if (!conexion) {
    return null;
  }
  if (conexion.fuera) {
    return (
      <Aviso boton="Volver a entrar" onClick={() => onIr({ tipo: 'correo' })}>
        <strong>La sesión de tu cuenta ya no vale en este dispositivo.</strong> Lo de aquí sigue aquí, pero no se guarda en otro sitio.
      </Aviso>
    );
  }
  if (conexion.porElegir) {
    return (
      <Aviso boton="Comparar y elegir" onClick={() => onIr({ tipo: 'elegirTodo' })}>
        <strong>Hay partidas aquí y en tu cuenta.</strong> Hasta que elijas con cuál te quedas, no se guarda nada. Mientras, se puede jugar.
      </Aviso>
    );
  }

  const { rechazados } = loPendiente();
  return (
    <>
      {ninosConChoque().map((id) => {
        const varios = leerNinos().length > 1;
        const nombre = varios ? NOMBRES[leerNinos().find((n) => n.id === id)!.dibujo] : null;
        return (
          <Aviso key={id} boton={enlaceDe(id)?.choque === 'borrado' ? 'Ver y elegir' : 'Comparar y elegir'} onClick={() => onIr({ tipo: 'elegirNino', id })}>
            {enlaceDe(id)?.choque === 'borrado' ? (
              <>
                <strong>Borraron lo{nombre ? ` de ${nombre}` : ' que hay aquí'} de tu cuenta, pero aquí había algo sin guardar.</strong> Hay que elegir si se borra
                también aquí.
              </>
            ) : (
              <>
                <strong>{nombre ?? 'Quien juega aquí'} jugó en dos dispositivos sin internet.</strong> Hay que elegir con cuál se queda. Mientras, puede seguir
                jugando.
              </>
            )}
          </Aviso>
        );
      })}
      {rechazados.length > 0 && (
        <Aviso boton="Ver tu cuenta" onClick={() => onIr({ tipo: 'cuenta' })}>
          <strong>Lo último{deQuien(rechazados)} no cabe en tu cuenta.</strong> Sigue en este dispositivo.
        </Aviso>
      )}
    </>
  );
}

const Aviso = ({ boton, onClick, children }: { boton: string; onClick: () => void; children: ReactNode }) => (
  <div className={css.aviso}>
    <span>{children}</span>
    <button className={css.accion} onClick={onClick}>
      {boton}
    </button>
  </div>
);
