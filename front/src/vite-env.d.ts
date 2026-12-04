/// <reference types="vite/client" />

// Type the optional public API URL used by the frontend service clients.
interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
