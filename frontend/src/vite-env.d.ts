interface ImportMetaEnv {
  readonly VITE_MAPBOX_ACCESS_TOKEN?: string
  readonly VITE_API_URL?: string
  readonly VITE_DATA_SOURCE?: 'api' | 'fixtures'
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
