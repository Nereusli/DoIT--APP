/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_CLOUD_ENDPOINT?: string
  readonly VITE_CLOUD_OAUTH_RELAY?: string
  readonly VITE_CLOUD_PUBLISHABLE_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
