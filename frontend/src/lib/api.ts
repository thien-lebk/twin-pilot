import type {
  Amenity,
  GlobeCountry,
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
  TransitionClip,
  Unit,
  UnitStatus,
  ViewFilterOption,
  ViewTag,
} from '../data/types'
import { projectHref } from './projectRoutes'
import { apiBaseUrl } from './dataSource'

// Uploaded files are served by this API (/v1/media/...), while design media and
// the generated web derivatives stay on the frontend origin (/media/...).
function apiMediaUrl(url: string): string {
  return url.startsWith('/v1/') ? `${apiBaseUrl}${url}` : url
}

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
  group?: string | null
  hotspot?: { x: number; y: number; label?: string } | null
  towerId: string | null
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
  transitionClips?: ApiTransitionClip[]
  filters: Array<{ id: string; label: string }>
}

type ApiTransitionClip = {
  id: string
  amenityId: string | null
  towerId: string | null
  fromView: string
  toView: string
  videoBase: string
  poster: string
  label: string
  caption: string
  /** Frames uploaded by the CMS splitter; null for a bundled folder sequence. */
  frames?: {
    version: 1
    width: number
    height: number
    fps: number
    count: number
    frames?: string[]
  } | null
}

type ApiScene = {
  id: string
  kind: string
  src: string
  preview: string
  title: string
  roomId: string | null
  caption: string
  defaultView?: { yaw: number; pitch: number; zoom: number | null } | null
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
  status: string
  price: number | null
  currency: string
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
const unitStatuses: ReadonlySet<string> = new Set(['available', 'reserved', 'sold', 'coming_soon'])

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
    slug: dto.slug,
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
    heroImage: dto.heroImage ? apiMediaUrl(dto.heroImage) : dto.heroImage,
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
    group: dto.group ?? null,
    hotspot: (dto.hotspot as Amenity['hotspot']) ?? null,
    towerId: dto.towerId ?? null,
    sceneId: dto.sceneId,
    thumbnail: apiMediaUrl(dto.thumbnail),
    description: dto.description,
  }
}

function toScene(dto: ApiScene): Scene {
  return {
    id: dto.id,
    kind: 'panorama',
    src: apiMediaUrl(dto.src),
    preview: apiMediaUrl(dto.preview),
    title: dto.title,
    roomId: dto.roomId ?? undefined,
    caption: dto.caption,
    defaultView: dto.defaultView ?? null,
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
    status: unitStatuses.has(dto.status) ? (dto.status as UnitStatus) : 'available',
    price: dto.price,
    currency: dto.currency,
    bedrooms: dto.bedrooms,
    bathrooms: dto.bathrooms,
    parking: dto.parking,
    areas: dto.areas,
    views: dto.views,
    planImage: apiMediaUrl(dto.planImage),
    planAspect: dto.planAspect,
    rooms: dto.rooms,
    scenes: dto.scenes,
    firstSceneId: dto.firstSceneId,
  }
}

function toMasterplan(dto: ApiMasterplan | null): Masterplan {
  return {
    image: dto?.image ? apiMediaUrl(dto.image) : '/media/masterplan/master-plan-view-1920.webp',
    video: dto?.video ? apiMediaUrl(dto.video) : undefined,
    poster: dto?.poster ? apiMediaUrl(dto.poster) : undefined,
  }
}

function toFilters(dto: Array<{ id: string; label: string }>): ViewFilterOption[] {
  const filters = dto
    .filter((filter): filter is { id: 'all' | ViewTag; label: string } => filter.id === 'all' || viewTags.has(filter.id))
    .map((filter) => ({ id: filter.id, label: filter.label }))

  return filters.length > 0 ? filters : [{ id: 'all', label: 'All towers' }]
}

/** The project a tower belongs to — flat /towers/:id routes carry no project slug. */
export async function fetchTowerProjectSlug(towerId: string, signal: AbortSignal): Promise<string> {
  const dto = await getJson<{ project: { slug: string } }>(`/v1/towers/${encodeURIComponent(towerId)}`, signal)
  return dto.project.slug
}

/** The project a unit belongs to — flat /units/:id routes carry no project slug. */
export async function fetchUnitProjectSlug(unitId: string, signal: AbortSignal): Promise<string> {
  const dto = await getJson<{ project: { slug: string } }>(`/v1/units/${encodeURIComponent(unitId)}`, signal)
  return dto.project.slug
}

export async function fetchProjectBundle(slug: string, signal: AbortSignal): Promise<ProjectBundle> {
  const dto = await getJson<ApiBootstrap>(`/v1/projects/${encodeURIComponent(slug)}/bootstrap`, signal)
  return {
    project: toProject(dto.project),
    masterplan: toMasterplan(dto.masterplan),
    towers: dto.towers.map(toTower),
    amenities: dto.amenities.map(toAmenity),
    transitionClips: (dto.transitionClips ?? []).map(
      (clip): TransitionClip => ({
        id: clip.id,
        amenityId: clip.amenityId ?? null,
        towerId: clip.towerId ?? null,
        fromView: clip.fromView,
        toView: clip.toView,
        videoBase: apiMediaUrl(clip.videoBase),
        poster: apiMediaUrl(clip.poster),
        label: clip.label,
        caption: clip.caption,
        frames: clip.frames
          ? {
              ...clip.frames,
              // The frames live in the media store, which the API serves.
              frames: clip.frames.frames?.map(apiMediaUrl),
            }
          : null,
      }),
    ),
    filters: toFilters(dto.filters),
  }
}

export async function fetchUnit(unitId: string, signal: AbortSignal): Promise<Unit> {
  const dto = await getJson<{ unit: ApiUnit }>(`/v1/units/${encodeURIComponent(unitId)}`, signal)
  return toUnit(dto.unit)
}

export async function fetchTowerUnits(towerId: string, signal: AbortSignal): Promise<Unit[]> {
  const dto = await getJson<{ units: ApiUnit[] }>(`/v1/towers/${encodeURIComponent(towerId)}/units`, signal)
  return dto.units.map(toUnit)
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

type ApiCountry = {
  id: string
  slug: string
  name: string
  isoCode: string
  coordinates: ApiCoordinates
  zoom: number
  projects: ApiProject[]
}

export type GlobeData = {
  countries: GlobeCountry[]
  unassigned: GlobeProject[]
}

function toGlobeProject(project: ApiProject, country?: { isoCode: string }): GlobeProject {
  return {
    id: project.id,
    slug: project.slug,
    name: project.name,
    address: `${project.district} ${project.location}, ${project.city}, ${project.country}`,
    image: project.heroImage ?? '',
    city: project.city,
    country: project.country,
    countryCode: country?.isoCode ?? 'AE',
    coordinates: [project.coordinates.longitude, project.coordinates.latitude] as const,
    route: project.route ?? projectHref({ slug: project.slug }),
  }
}

export async function fetchGlobeCountries(signal: AbortSignal): Promise<GlobeData> {
  const dto = await getJson<{ countries: ApiCountry[]; unassigned?: ApiProject[] }>('/v1/countries', signal)
  if (dto.countries.length === 0 && (dto.unassigned ?? []).length === 0) {
    throw new ApiError('No published projects found', 404)
  }

  return {
    countries: dto.countries.map((country) => ({
      id: country.id,
      slug: country.slug,
      name: country.name,
      isoCode: country.isoCode,
      coordinates: [country.coordinates.longitude, country.coordinates.latitude] as const,
      zoom: country.zoom,
      projects: country.projects.map((project) => toGlobeProject(project, country)),
    })),
    unassigned: (dto.unassigned ?? []).map((project) => toGlobeProject(project)),
  }
}

export type EnquiryInput = {
  projectId?: string
  unitId?: string
  name: string
  email?: string
  phone?: string
  message?: string
  consent: true
  language: 'en' | 'ar'
  source?: string
}

export type EnquiryReceipt = {
  id: string
  status: string
  createdAt: string
}

export async function submitEnquiry(input: EnquiryInput): Promise<EnquiryReceipt> {
  const response = await fetch(`${apiBaseUrl}/v1/enquiries`, {
    method: 'POST',
    cache: 'no-store',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })

  const payload = (await response.json().catch(() => null)) as (EnquiryReceipt & { error?: string }) | null
  if (!response.ok) {
    throw new ApiError(payload?.error ?? `Request failed with status ${response.status}`, response.status)
  }
  return payload as EnquiryReceipt
}
