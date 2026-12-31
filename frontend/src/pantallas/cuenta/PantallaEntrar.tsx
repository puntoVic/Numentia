import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { cerrarSesion, entrar, pedirCodigo } from '../../api/cuenta';
import { ErrorApi } from '../../api/cliente';
import { conectar } from '../../cuenta/elegir';
import { esteEquipo } from '../../pwa/instalacion';
import { Marco } from '../comun/Tarjetas';
import tarjetas from '../comun/Tarjetas.module.css';
import css from './Cuenta.module.css';
import { alComprobarElCodigo, alPedirElCodigo, pareceUnCorreo, porQueNo, tipoDe } from './textos';

/** El número del texto que se acepta aquí. Si cambia lo que se guarda, cambia el texto y sube el número. */
const PERMISO = 1;

const CIFRAS = 6;

/** Antes de poder pedir otro: suele tardar unos segundos en llegar. */
const ESPERA_MS = 60_000;

interface PropsCorreo {
  correo: string;
  onPedido: (correo: string, peticion: string) => void;
  onVolver: () => void;
}

export function PantallaCorreo({ correo: deAntes, onPedido, onVolver }: PropsCorreo) {
  const [correo, setCorreo] = useState(deAntes);
  const [acepta, setAcepta] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);
  const [mandando, setMandando] = useState(false);

  const pedir = async () => {
    const limpio = correo.trim();
    if (!pareceUnCorreo(limpio)) {
      return setFallo('Ese correo no parece completo. Revísalo.');
    }
    if (!acepta) {
      return setFallo('Para guardar el progreso hace falta que lo aceptes.');
    }
    setFallo(null);
    setMandando(true);
    try {
      onPedido(limpio, await pedirCodigo(limpio));
    } catch (error) {
      setFallo(alPedirElCodigo(error));
      setMandando(false);
    }
  };

  return (
    <Marco titulo="Entra con tu correo" onVolver={onVolver}>
      <Formulario onEnviar={() => void pedir()}>
        <label className={css.campo}>
          Tu correo, el de un adulto
          <input
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="nombre@correo.com"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
          />
        </label>
        <p>Te mandamos un código de seis cifras. Si es la primera vez, se crea tu cuenta.</p>
        <p className={tarjetas.nota}>
          Guardaremos tu correo y el progreso de quienes juegan aquí: niveles, pegatinas y qué practicó cada día. Sin nombres ni edades. Puedes
          borrarlo cuando quieras.
        </p>
        <label className={css.acepta}>
          <input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} />
          Soy su madre, padre o tutor, y acepto que se guarde.
        </label>
        <Fallo texto={fallo} />
        <button className={`${tarjetas.boton} ${tarjetas.principal}`} disabled={mandando}>
          {mandando ? 'Mandando…' : 'Mandarme el código'}
        </button>
      </Formulario>
    </Marco>
  );
}

interface PropsCodigo {
  correo: string;
  peticion: string;
  /** Ya con la sesión guardada aquí. `true` si había partidas en los dos sitios. */
  onDentro: (porElegir: boolean) => void;
  onPedido: (correo: string, peticion: string) => void;
  onVolver: () => void;
}

export function PantallaCodigo({ correo, peticion, onDentro, onPedido, onVolver }: PropsCodigo) {
  const [codigo, setCodigo] = useState('');
  const [fallo, setFallo] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [puedePedirOtro, setPuedePedirOtro] = useState(false);
  const llave = useRef<string | null>(null);

  useEffect(() => {
    const espera = setTimeout(() => setPuedePedirOtro(true), ESPERA_MS);
    return () => clearTimeout(espera);
  }, [peticion]);

  const comprobar = async () => {
    if (codigo.length < CIFRAS && !llave.current) {
      return setFallo('Faltan cifras: son seis.');
    }
    setFallo(null);
    setAviso(null);
    setOcupado(true);
    try {
      // El código vale una vez. Si después se corta la conexión, se sigue con la llave que ya se tiene.
      llave.current ??= await entrar({ correo, peticion, codigo, permiso: PERMISO, dispositivo: tipoDe(esteEquipo().guia) });
    } catch (error) {
      setFallo(alComprobarElCodigo(error));
      setCodigo('');
      setPuedePedirOtro(true);
      return setOcupado(false);
    }
    try {
      onDentro(await conectar(llave.current, correo));
    } catch (error) {
      if (error instanceof ErrorApi) {
        setFallo(porQueNo(error));
      } else {
        void cerrarSesion(llave.current).catch(() => {});
        setFallo('No queda sitio en este dispositivo para usar la cuenta. No ha cambiado nada.');
      }
      setOcupado(false);
    }
  };

  const pedirOtro = async () => {
    setFallo(null);
    setOcupado(true);
    try {
      onPedido(correo, await pedirCodigo(correo));
      setCodigo('');
      setPuedePedirOtro(false);
      setAviso('Te hemos mandado otro. Escribe el del último correo.');
    } catch (error) {
      setFallo(alPedirElCodigo(error));
    }
    setOcupado(false);
  };

  return (
    <Marco titulo="Escribe el código" onVolver={onVolver}>
      <Formulario onEnviar={() => void comprobar()}>
        <p>
          Lo mandamos a <strong className={css.correo}>{correo}</strong>. Vale 10 minutos.
        </p>
        <label className={css.campo}>
          Las seis cifras
          <input
            className={`${css.cifras} ${fallo ? css.malo : ''}`}
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            value={codigo}
            // Se puede pegar con espacios.
            onChange={(e) => setCodigo(e.target.value.replace(/\D/g, '').slice(0, CIFRAS))}
          />
        </label>
        {fallo ? (
          <Fallo texto={fallo} />
        ) : (
          <p className={tarjetas.nota} role="status">
            {aviso ?? `¿No llega? Mira en correo no deseado.${puedePedirOtro ? '' : ' Podrás pedir otro en un minuto.'}`}
          </p>
        )}
        <button className={`${tarjetas.boton} ${tarjetas.principal}`} disabled={ocupado}>
          {ocupado ? 'Un momento…' : 'Entrar'}
        </button>
        <p className={css.enlaces}>
          <button type="button" className={css.enlace} onClick={onVolver}>
            Cambiar el correo
          </button>
          {puedePedirOtro && (
            <button type="button" className={css.enlace} disabled={ocupado} onClick={() => void pedirOtro()}>
              Mandarme otro código
            </button>
          )}
        </p>
      </Formulario>
    </Marco>
  );
}

function Formulario({ onEnviar, children }: { onEnviar: () => void; children: ReactNode }) {
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    onEnviar();
  };
  return (
    <div className={`${tarjetas.tarjetas} ${tarjetas.una}`}>
      {/* Lo comprueba la app: los avisos del navegador salen en su idioma y no dicen qué hacer. */}
      <form className={tarjetas.tarjeta} noValidate onSubmit={enviar}>
        {children}
      </form>
    </div>
  );
}

const Fallo = ({ texto }: { texto: string | null }) =>
  texto && (
    <p className={tarjetas.problema} role="alert">
      {texto}
    </p>
  );
