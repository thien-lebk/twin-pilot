import type {
  Amenity,
  GlobeProject,
  Masterplan,
  Point,
  Project,
  ProjectBundle,
  Room,
  Scene,
  SceneHotspot,
  Tower,
  TowerOverlay,
  Unit,
  ViewFilterOption,
  ViewTag,
} from '../data/types'
import { PROJECT_SLUG } from './projectRoutes'
import { apiBaseUrl } from './dataSource'

type ApiCoordinates = {
  latitude: number
  longitude: number
}

type ApiProject = {
  id: string
  slug: string
  name: string
  location: string
  city: string
  district: string
  country: string
  towers: number
  availableUnits: number
  handover: string
  coordinates: ApiCoordinates
  heroImage: string | null
  route?: string
}

type ApiTower = {
  id: string
  slug: string
  name: string
  code: string
  projectId: string
  heroImage: string
  hotspot: Point[]
  overlay: TowerOverlay | null
  websiteUrl: string | null
  floors: number
  availableUnits: number | null
  handover: string
  views: string[]
  description: string
  unitIds: string[]
}

type ApiAmenity = {
  id: string
  name: string
  category: 'exterior' | 'interior'
  sceneId: string
  thumbnail: string
  description: string
}

type ApiMasterplan = {
  image: string
  video: string | null
  poster: string | null
}

type ApiBootstrap = {
  project: ApiProject
  masterplan: ApiMasterplan | null
  towers: ApiTower[]
  amenities: ApiAmenity[]
  filters: Array<{ id: string; label: string }>
}

type ApiScene = {
  id: string
  kind: string
  src: string
  preview: string
  title: string
  roomId: string | null
  caption: string
  hotspots: Array<{
    id: string
    targetSceneId: string
    yaw: number
    pitch?: number | null
    label: string
  }>
}

type ApiUnit = {
  id: string
  towerId: string
  code: string
  type: string
  floor: string
  bedrooms: number
  bathrooms: number
  parking: number
  areas: {
    saleable: number
    balcony: number
    total: number
  }
  views: string[]
  planImage: string
  planAspect: number
  rooms: Room[]
  scenes: string[]
  firstSceneId: string
}

type ApiUnitTour = {
  unit: ApiUnit
  scenes: ApiScene[]
}

type ApiAmenityScene = {
  amenity: ApiAmenity
  scene: ApiScene
}

const viewTags: ReadonlySet<string> = new Set(['sea', 'partial-sea', 'pool', 'heritage'])

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

async function getJson<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    signal,
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  })

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`
    try {
      const payload = (await response.json()) as { error?: string }
      if (payload.error) message = payload.error
    } catch {
      // Keep the status-based message when the response is not JSON.
    }
    throw new ApiError(message, response.status)
  }

  return (await response.json()) as T
}

function formatCoordinates({ latitude, longitude }: ApiCoordinates): string {
  const latHemisphere = latitude >= 0 ? 'N' : 'S'
  const lngHemisphere = longitude >= 0 ? 'E' : 'W'
  return `${Math.abs(latitude).toFixed(4)}° ${latHemisphere}, ${Math.abs(longitude).toFixed(4)}° ${lngHemisphere}`
}

function toProject(dto: ApiProject): Project {
  return {
    id: dto.id,
    name: dto.name,
    location: dto.location,
    city: dto.city,
    district: dto.district,
    towers: dto.towers,
    availableUnits: dto.availableUnits,
    handover: dto.handover,
    coordinates: formatCoordinates(dto.coordinates),
  }
}

function toTower(dto: ApiTower): Tower {
  return {
    id: dto.id,
    name: dto.name,
    code: dto.code,
    projectId: dto.projectId,
    heroImage: dto.heroImage,
    hotspot: dto.hotspot,
    overlay: dto.overlay ?? undefined,
    websiteUrl: dto.websiteUrl ?? undefined,
    floors: dto.floors,
    availableUnits: dto.availableUnits,
    handover: dto.handover,
    views: dto.views.filter((view): view is ViewTag => viewTags.has(view)),
    description: dto.description,
    unitIds: dto.unitIds,
  }
}

function toAmenity(dto: ApiAmenity): Amenity {
  return {
    id: dto.id,
    name: dto.name,
    category: dto.category,
    sceneId: dto.sceneId,
    thumbnail: dto.thumbnail,
    description: dto.description,
  }
}

function toScene(dto: ApiScene): Scene {
  return {
    id: dto.id,
    kind: 'panorama',
    src: dto.src,
    preview: dto.preview,
    title: dto.title,
    roomId: dto.roomId ?? undefined,
    caption: dto.caption,
    hotspots: dto.hotspots.map(
      (hotspot): SceneHotspot => ({
        id: hotspot.id,
        targetSceneId: hotspot.targetSceneId,
        yaw: hotspot.yaw,
        pitch: hotspot.pitch ?? undefined,
        label: hotspot.label,
      }),
    ),
  }
}

function toUnit(dto: ApiUnit): Unit {
  return {
    id: dto.id,
    towerId: dto.towerId,
    code: dto.code,
    type: dto.type,
    floor: dto.floor,
    bedrooms: dto.bedrooms,
    bathrooms: dto.bathrooms,
    parking: dto.parking,
    areas: dto.areas,
    views: dto.views,
    planImage: dto.planImage,
    planAspect: dto.planAspect,
    rooms: dto.rooms,
    scenes: dto.scenes,
    firstSceneId: dto.firstSceneId,
  }
}

function toMasterplan(dto: ApiMasterplan | null): Masterplan {
  return {
    image: dto?.image ?? '/media/masterplan/master-plan-view-1920.webp',
    video: dto?.video ?? undefined,
    poster: dto?.poster ?? undefined,
  }
}

function toFilters(dto: Array<{ id: string; label: string }>): ViewFilterOption[] {
  const filters = dto
    .filter((filter): filter is { id: 'all' | ViewTag; label: string } => filter.id === 'all' || viewTags.has(filter.id))
    .map((filter) => ({ id: filter.id, label: filter.label }))

  return filters.length > 0 ? filters : [{ id: 'all', label: 'All towers' }]
}

export async function fetchProjectBundle(signal: AbortSignal): Promise<ProjectBundle> {
  const dto = await getJson<ApiBootstrap>(`/v1/projects/${PROJECT_SLUG}/bootstrap`, signal)
  return {
    project: toProject(dto.project),
    masterplan: toMasterplan(dto.masterplan),
    towers: dto.towers.map(toTower),
    amenities: dto.amenities.map(toAmenity),
    filters: toFilters(dto.filters),
  }
}

export async function fetchUnit(unitId: string, signal: AbortSignal): Promise<Unit> {
  const dto = await getJson<{ unit: ApiUnit }>(`/v1/units/${encodeURIComponent(unitId)}`, signal)
  return toUnit(dto.unit)
}

export async function fetchUnitTour(
  unitId: string,
  signal: AbortSignal,
): Promise<{ unit: Unit; scenes: Scene[] }> {
  const dto = await getJson<ApiUnitTour>(`/v1/units/${encodeURIComponent(unitId)}/tour`, signal)
  const scenesById = new Map(dto.scenes.map((scene) => [scene.id, toScene(scene)]))
  return {
    unit: toUnit(dto.unit),
    scenes: dto.unit.scenes.flatMap((id) => {
      const scene = scenesById.get(id)
      return scene ? [scene] : []
    }),
  }
}

export async function fetchAmenityScene(amenityId: string, signal: AbortSignal): Promise<Scene> {
  const dto = await getJson<ApiAmenityScene>(`/v1/amenities/${encodeURIComponent(amenityId)}`, signal)
  return toScene(dto.scene)
}

export async function fetchGlobeProject(signal: AbortSignal): Promise<GlobeProject> {
  const dto = await getJson<{ projects: ApiProject[] }>('/v1/projects', signal)
  const project = dto.projects[0]
  if (!project) throw new ApiError('No published projects found', 404)

  return {
    id: project.id,
    name: project.name,
    address: `${project.district} ${project.location}, ${project.city}, ${project.country}`,
    city: project.city,
    country: project.country,
    countryCode: 'AE',
    coordinates: [project.coordinates.longitude, project.coordinates.latitude],
    route: project.route ?? `/abu-dhabi/${project.slug}?lang=en`,
  }
}
