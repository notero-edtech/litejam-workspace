/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_KEYCLOAK_URL: string
  readonly VITE_KEYCLOAK_REALM: string
  readonly VITE_KEYCLOAK_CLIENT_ID: string
  /** Backend base, as seen from the browser. A path is served by the dev proxy. */
  readonly VITE_BASE_API_URL: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

/** Injected by `define` in vite.config.ts — see the Settings > About panel. */
declare const __APP_INFO__: {
  name: string
  version: string
  buildTime: string
  deps: {
    react: string
    mantine: string
    reactRouter: string
    vite: string
  }
}
