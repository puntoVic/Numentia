import { useEffect } from 'react';

/** Teclado físico: útil para probar en el ordenador. */
export function useTecladoFisico(onDigito: (digito: number) => void, onBorrar: () => void, onAceptar: () => void): void {
  useEffect(() => {
    const alPulsar = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) onDigito(Number(e.key));
      else if (e.key === 'Backspace') onBorrar();
      else if (e.key === 'Enter') onAceptar();
    };
    window.addEventListener('keydown', alPulsar);
    return () => window.removeEventListener('keydown', alPulsar);
  }, [onDigito, onBorrar, onAceptar]);
}
