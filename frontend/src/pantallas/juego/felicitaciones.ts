const FELICITACIONES = ['¡Muy bien!', '¡Genial!', '¡Bravo!', '¡Así se hace!', '¡Perfecto!'];

/** Cambia de un acierto al siguiente. */
export const felicitacion = (respuestas: number): string => FELICITACIONES[respuestas % FELICITACIONES.length]!;
