// Sacar un archivo del navegador: con el menú de compartir del sistema, donde lo haya, o como una descarga.

const comoArchivo = (nombre: string, texto: string): File => new File([texto], nombre, { type: 'text/plain' });

export const sePuedeCompartir = (): boolean => navigator.canShare?.({ files: [comoArchivo('prueba.txt', '')] }) ?? false;

/** Que haya salido de aquí no quiere decir que haya llegado: eso el navegador no lo dice. */
export async function compartir(nombre: string, texto: string): Promise<'enviado' | 'cancelado' | 'imposible'> {
  try {
    await navigator.share({ files: [comoArchivo(nombre, texto)] });
    return 'enviado';
  } catch (error) {
    return (error as Error).name === 'AbortError' ? 'cancelado' : 'imposible';
  }
}

export function descargar(nombre: string, texto: string): void {
  const url = URL.createObjectURL(comoArchivo(nombre, texto));
  Object.assign(document.createElement('a'), { href: url, download: nombre }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000); // El navegador puede tardar: a veces pregunta antes dónde guardarlo.
}
