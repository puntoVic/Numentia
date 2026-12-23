interface ImportMetaEnv {
  /** URL pública de la API. Vacía en local (Vite reenvía /api a la API). */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
