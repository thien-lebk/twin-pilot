import type { Project, ViewTag } from './types'

export const project: Project = {
  id: 'the-artery',
  slug: 'makers-district',
  name: 'The Artery',
  location: 'Al Reem Island',
  city: 'Abu Dhabi',
  district: 'Makers District',
  towers: 5,
  availableUnits: 612,
  handover: '2027',
  coordinates: '24.4977° N, 54.4072° E',
}

export const viewFilters: ReadonlyArray<{ id: 'all' | ViewTag; label: string }> = [
  { id: 'all', label: 'All towers' },
  { id: 'sea', label: 'Sea view' },
  { id: 'pool', label: 'Pool view' },
  { id: 'partial-sea', label: 'Partial sea view' },
  { id: 'heritage', label: 'Heritage museum' },
]

export const masterplan = {
  image: '/media/masterplan/master-plan-view-1920.webp',
  video: '/media/masterplan/masterplan-loop-1080.mp4',
  poster: '/media/masterplan/master-plan-view-1920.webp',
} as const
