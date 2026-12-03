export type DataSource = 'api' | 'fixtures'

const configuredSource = import.meta.env.VITE_DATA_SOURCE
const configuredApiUrl = import.meta.env.VITE_API_URL?.trim()

export const dataSource: DataSource =
  configuredSource === 'api' || configuredSource === 'fixtures'
    ? configuredSource
    : configuredApiUrl
      ? 'api'
      : 'fixtures'

export const apiBaseUrl = (
  configuredApiUrl || (import.meta.env.DEV ? 'http://localhost:8787' : '')
).replace(/\/$/, '')
