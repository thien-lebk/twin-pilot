import { makersDistrict } from '../features/discovery/discoveryData'
import type { GlobeProject } from '../data/types'
import { fetchGlobeProject } from './api'
import { dataSource } from './dataSource'

export async function loadGlobeProject(signal: AbortSignal): Promise<GlobeProject> {
  if (dataSource === 'api') return fetchGlobeProject(signal)
  return makersDistrict
}
