import type { Project, TransitionClip, ViewTag } from './types'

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

/**
 * Camera moves between screens. `amenityId` ties a pair to the exterior amenity
 * it enters or leaves and `towerId` ties it to one tower, so the tower and the
 * master plan can look up their own clip instead of hardcoding a video path.
 * `null` in either field means the clip covers every amenity / tower.
 */
export const transitionClips: readonly TransitionClip[] = [
  {
    id: 'master-to-tower',
    amenityId: null,
    towerId: null,
    fromView: 'masterplan',
    toView: 'tower',
    videoBase: '/media/transitions/master-to-tower',
    poster: '/media/posters/master-to-tower.webp',
    label: 'Entering tower',
    caption: 'Master plan to tower view',
  },
  {
    // Same film as the project-wide entry, scoped to one tower: the CMS field
    // that keeps a building's film from playing for another building.
    id: 'master-to-tower-sunstone',
    amenityId: null,
    towerId: 'sunstone',
    fromView: 'masterplan',
    toView: 'tower',
    videoBase: '/media/transitions/master-to-tower',
    poster: '/media/posters/master-to-tower.webp',
    label: 'Entering Sunstone',
    caption: 'Master plan to Sunstone',
  },
  {
    id: 'master-to-tower-reverse',
    amenityId: null,
    towerId: null,
    fromView: 'tower',
    toView: 'masterplan',
    videoBase: '/media/transitions/master-to-tower-reverse',
    poster: '/media/posters/master-to-tower-reverse.webp',
    label: 'Back to the master plan',
    caption: 'Tower view to master plan',
  },
  {
    id: 'tower-to-pool',
    amenityId: 'pool',
    towerId: 'sunstone',
    fromView: 'tower',
    toView: 'amenity',
    videoBase: '/media/transitions/tower-to-pool',
    poster: '/media/posters/tower-to-pool.webp',
    label: 'Pool deck',
    caption: 'Tower view to pool amenity',
  },
  {
    id: 'tower-to-pool-reverse',
    amenityId: 'pool',
    towerId: 'sunstone',
    fromView: 'amenity',
    toView: 'tower',
    videoBase: '/media/transitions/tower-to-pool-reverse',
    poster: '/media/posters/tower-to-pool-reverse.webp',
    label: 'Back to the tower',
    caption: 'Pool amenity to tower view',
  },
  {
    id: 'master-to-promenade',
    amenityId: 'promenade',
    towerId: null,
    fromView: 'masterplan',
    toView: 'amenity',
    videoBase: '/media/transitions/master-to-promenade',
    poster: '/media/posters/master-to-promenade.webp',
    label: 'Walking the promenade',
    caption: 'Master plan to waterfront promenade',
  },
  {
    id: 'master-to-promenade-reverse',
    amenityId: null,
    towerId: null,
    fromView: 'amenity',
    toView: 'masterplan',
    videoBase: '/media/transitions/master-to-promenade-reverse',
    poster: '/media/posters/master-to-promenade-reverse.webp',
    label: 'Walking back to the master plan',
    caption: 'Promenade to master plan view',
  },
]
