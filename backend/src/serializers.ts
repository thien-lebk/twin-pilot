const mediaBaseUrl = process.env.MEDIA_BASE_URL?.replace(/\/$/, '') ?? ''

export function mediaUrl(path: string): string {
  if (!mediaBaseUrl || !path.startsWith('/media/')) return path
  return `${mediaBaseUrl}${path}`
}

export const viewFilters = [
  { id: 'all', label: 'All towers' },
  { id: 'sea', label: 'Sea view' },
  { id: 'pool', label: 'Pool view' },
  { id: 'partial-sea', label: 'Partial sea view' },
  { id: 'heritage', label: 'Heritage museum' },
] as const

type ProjectRecord = {
  id: string
  slug: string
  name: string
  location: string
  city: string
  district: string
  country: string
  latitude: number
  longitude: number
  handover: string
  totalTowers: number
  availableUnits: number
  heroImage: string | null
}

type TowerRecord = {
  id: string
  slug: string
  projectId: string
  name: string
  code: string
  heroImage: string
  hotspot: unknown
  overlay: unknown
  websiteUrl: string | null
  floors: number
  availableUnits: number | null
  handover: string
  views: string[]
  description: string
  units?: Array<{ id: string }>
}

type UnitRecord = {
  id: string
  towerId: string
  code: string
  type: string
  floor: string
  bedrooms: number
  bathrooms: number
  parking: number
  saleable: number
  balcony: number
  totalArea: number
  views: string[]
  planImage: string
  planAspect: number
  rooms: unknown
  scenes: string[]
  firstSceneId: string
  status: string
  price: number | null
  currency: string
}

type SceneRecord = {
  id: string
  kind: string
  src: string
  preview: string
  title: string
  roomId: string | null
  caption: string
  hotspots: unknown
}

type AmenityRecord = {
  id: string
  name: string
  category: string
  sceneId: string
  thumbnail: string
  description: string
}

type MasterplanRecord = {
  image: string
  video: string | null
  poster: string | null
}

export function projectDto(project: ProjectRecord) {
  return {
    id: project.id,
    slug: project.slug,
    name: project.name,
    location: project.location,
    city: project.city,
    district: project.district,
    country: project.country,
    towers: project.totalTowers,
    availableUnits: project.availableUnits,
    handover: project.handover,
    coordinates: {
      latitude: project.latitude,
      longitude: project.longitude,
    },
    heroImage: project.heroImage ? mediaUrl(project.heroImage) : null,
    route: `/abu-dhabi/${project.slug}?lang=en`,
  }
}

export function towerDto(tower: TowerRecord) {
  return {
    id: tower.id,
    slug: tower.slug,
    name: tower.name,
    code: tower.code,
    projectId: tower.projectId,
    heroImage: mediaUrl(tower.heroImage),
    hotspot: tower.hotspot,
    overlay: tower.overlay,
    websiteUrl: tower.websiteUrl,
    floors: tower.floors,
    availableUnits: tower.availableUnits,
    handover: tower.handover,
    views: tower.views,
    description: tower.description,
    unitIds: tower.units?.map((unit) => unit.id) ?? [],
  }
}

export function unitDto(unit: UnitRecord) {
  return {
    id: unit.id,
    towerId: unit.towerId,
    code: unit.code,
    type: unit.type,
    floor: unit.floor,
    bedrooms: unit.bedrooms,
    bathrooms: unit.bathrooms,
    parking: unit.parking,
    areas: {
      saleable: unit.saleable,
      balcony: unit.balcony,
      total: unit.totalArea,
    },
    views: unit.views,
    planImage: mediaUrl(unit.planImage),
    planAspect: unit.planAspect,
    rooms: unit.rooms,
    scenes: unit.scenes,
    firstSceneId: unit.firstSceneId,
    status: unit.status,
    price: unit.price,
    currency: unit.currency,
  }
}

export function sceneDto(scene: SceneRecord) {
  return {
    id: scene.id,
    kind: scene.kind,
    src: mediaUrl(scene.src),
    preview: mediaUrl(scene.preview),
    title: scene.title,
    roomId: scene.roomId,
    caption: scene.caption,
    hotspots: scene.hotspots,
  }
}

export function amenityDto(amenity: AmenityRecord) {
  return {
    id: amenity.id,
    name: amenity.name,
    category: amenity.category,
    sceneId: amenity.sceneId,
    thumbnail: mediaUrl(amenity.thumbnail),
    description: amenity.description,
  }
}

export function masterplanDto(masterplan: MasterplanRecord | null) {
  if (!masterplan) return null
  return {
    image: mediaUrl(masterplan.image),
    video: masterplan.video ? mediaUrl(masterplan.video) : null,
    poster: masterplan.poster ? mediaUrl(masterplan.poster) : null,
  }
}
