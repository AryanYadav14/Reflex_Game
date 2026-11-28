/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_NAME?: string;
  readonly VITE_CREATOR_LABEL?: string;
  readonly VITE_DEDICATION_LABEL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
