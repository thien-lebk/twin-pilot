import { uaeWithProjects } from '../features/discovery/discoveryData'
import { fetchGlobeCountries, type GlobeData } from './api'
import { dataSource } from './dataSource'

export type { GlobeData }

export async function loadGlobe(signal: AbortSignal): Promise<GlobeData> {
  if (dataSource === 'api') return fetchGlobeCountries(signal)
  return { countries: [uaeWithProjects], unassigned: [] }
}
