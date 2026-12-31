interface ImportMetaEnv {
  /** URL pública de la API. Vacía en local (Vite reenvía /api a la API). */
  readonly VITE_API_URL?: string;
  /** Qué no cuesta usarla. Cambia si hay cuentas; se escribe en `vite.config.ts`. */
  readonly GRATIS: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** Las pantallas de las cuentas todavía no van en la app publicada: solo en desarrollo, o al compilar con `VITE_CUENTAS=si`. */
declare const __HAY_CUENTAS__: boolean;
