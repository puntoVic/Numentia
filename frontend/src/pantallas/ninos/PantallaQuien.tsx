import { useEffect } from 'react';
import { leerNinos, NOMBRES, olvidarQuien } from '../../progreso/ninosLocal';
import css from './Cartas.module.css';
import { Carta, Cartas } from './Cartas';

/** Con dos niños o más, al abrir la app y al volver a ella después de un rato. Cada uno toca su dibujo. */
export function PantallaQuien({ onElegir }: { onElegir: (id: number) => void }) {
  const ninos = leerNinos();
  useEffect(olvidarQuien, []);

  return (
    <main className={css.pantalla}>
      <h1 className={css.titulo}>¿Quién juega?</h1>
      <Cartas cuantas={ninos.length}>
        {ninos.map(({ id, dibujo }) => (
          <Carta key={id} dibujo={dibujo} texto={NOMBRES[dibujo]} onClick={() => onElegir(id)} />
        ))}
      </Cartas>
    </main>
  );
}
