interface ImportMetaEnv {
  /** URL pública del gateway. Vacía en local (Vite reenvía /api al gateway). */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
