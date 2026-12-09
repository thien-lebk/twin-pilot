const mediaBaseUrl = process.env.MEDIA_BASE_URL?.replace(/\/$/, '') ?? ''

export function mediaUrl(path: string): string {
  if (!mediaBaseUrl || !path.startsWith('/media/')) return path
  return `${mediaBaseUrl}${path}`
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

type ProjectRecord = {
  id: string
  slug: string
  name: string
  location: string
  city: string
  district: string
  country: string
  countryId?: string | null
  countryRef?: { id: string; slug: string; name: string; isoCode: string } | null
  latitude: number
  longitude: number
  handover: string
  totalTowers: number
  availableUnits: number
  heroImage: string | null
}

type CountryRecord = {
  id: string
  slug: string
  name: string
  isoCode: string
  latitude: number
  longitude: number
  zoom: number
  projects?: ProjectRecord[]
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
  views: unknown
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
  views: unknown
  planImage: string
  planAspect: number
  rooms: RoomRecord[]
  scenes: unknown
  firstSceneId: string
  status: string
  price: number | null
  currency: string
}

type RoomRecord = {
  id: string
  label: string
  shortLabel: string
  sceneIds: unknown
  planX: number
  planY: number
  planLabel: string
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
  defaultYaw: number | null
  defaultPitch: number | null
  defaultZoom: number | null
}

type AmenityRecord = {
  id: string
  name: string
  category: string
  group: string | null
  hotspot: unknown
  towerId: string | null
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
    countryCode: project.countryRef?.isoCode ?? null,
    countrySlug: project.countryRef?.slug ?? null,
  }
}

export function countryDto(country: CountryRecord) {
  return {
    id: country.id,
    slug: country.slug,
    name: country.name,
    isoCode: country.isoCode,
    coordinates: {
      latitude: country.latitude,
      longitude: country.longitude,
    },
    zoom: country.zoom,
    projects: (country.projects ?? []).map((project) => ({
      ...projectDto(project),
      countryCode: country.isoCode,
      countrySlug: country.slug,
    })),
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
    views: asStringArray(tower.views),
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
    views: asStringArray(unit.views),
    planImage: mediaUrl(unit.planImage),
    planAspect: unit.planAspect,
    // Kept in the shape the app already draws: percentages plus a hotspot label.
    rooms: unit.rooms.map((room) => ({
      id: room.id,
      label: room.label,
      shortLabel: room.shortLabel,
      sceneIds: Array.isArray(room.sceneIds) ? room.sceneIds : [],
      planHotspot: { x: room.planX, y: room.planY, label: room.planLabel },
    })),
    scenes: asStringArray(unit.scenes),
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
    // null when the scene has no authored camera and the viewer picks its own.
    defaultView:
      scene.defaultYaw === null && scene.defaultPitch === null && scene.defaultZoom === null
        ? null
        : {
            yaw: scene.defaultYaw ?? 0,
            pitch: scene.defaultPitch ?? 0,
            zoom: scene.defaultZoom ?? null,
          },
  }
}

export function amenityDto(amenity: AmenityRecord) {
  return {
    id: amenity.id,
    name: amenity.name,
    category: amenity.category,
    group: amenity.group ?? null,
    hotspot: amenity.hotspot ?? null,
    towerId: amenity.towerId ?? null,
    sceneId: amenity.sceneId,
    thumbnail: mediaUrl(amenity.thumbnail),
    description: amenity.description,
  }
}

export function transitionClipDto(clip: {
  id: string
  amenityId: string | null
  towerId: string | null
  fromView: string
  toView: string
  videoBase: string
  poster: string
  framesManifest: unknown
  label: string
  caption: string
  sortOrder: number
}) {
  return {
    id: clip.id,
    amenityId: clip.amenityId ?? null,
    towerId: clip.towerId ?? null,
    fromView: clip.fromView,
    toView: clip.toView,
    videoBase: mediaUrl(clip.videoBase),
    poster: mediaUrl(clip.poster),
    frames: clip.framesManifest ?? null,
    label: clip.label,
    caption: clip.caption,
    sortOrder: clip.sortOrder,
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
