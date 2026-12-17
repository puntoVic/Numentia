// Sonidos sintetizados con Web Audio: no hay archivos de audio que descargar ni empaquetar.

let contexto: AudioContext | null = null;

function audio(): AudioContext {
  contexto ??= new AudioContext();
  if (contexto.state === 'suspended') {
    void contexto.resume();
  }
  return contexto;
}

function tono(frecuencia: number, retrasoS: number, duracionS: number, forma: OscillatorType = 'sine', volumen = 0.18): void {
  const ctx = audio();
  const inicio = ctx.currentTime + retrasoS;
  const oscilador = ctx.createOscillator();
  const ganancia = ctx.createGain();

  oscilador.type = forma;
  oscilador.frequency.value = frecuencia;
  ganancia.gain.setValueAtTime(volumen, inicio);
  ganancia.gain.exponentialRampToValueAtTime(0.001, inicio + duracionS);

  oscilador.connect(ganancia).connect(ctx.destination);
  oscilador.start(inicio);
  oscilador.stop(inicio + duracionS);
}

function sonar(reproducir: () => void): void {
  try {
    reproducir();
  } catch {
    // Sin audio disponible: el feedback visual es suficiente.
  }
}

export const sonarAcierto = () => sonar(() => {
  tono(660, 0, 0.12);
  tono(880, 0.1, 0.2);
});

/** Suave a propósito: un fallo no debe sonar a castigo. */
export const sonarFallo = () => sonar(() => tono(260, 0, 0.3, 'triangle', 0.12));

export const sonarSubidaNivel = () => sonar(() => {
  [523, 659, 784, 1047].forEach((frecuencia, i) => tono(frecuencia, i * 0.1, 0.18));
});

/** Crea o reanuda el audio dentro de un toque del niño: después ya puede sonar desde temporizadores. */
export const desbloquearAudio = () => sonar(() => {
  audio();
});

/** Un «pop» suave cada vez que aparece un número: marca el ritmo sin distraer. */
export const sonarNumero = () => sonar(() => tono(520, 0, 0.08, 'sine', 0.07));
