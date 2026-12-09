export type ViewTag = 'sea' | 'partial-sea' | 'pool' | 'heritage'

export type Point = readonly [number, number]

export type TowerOverlay = {
  path: string
  viewBox: string
  x: number
  y: number
  width: number
  height: number
}

export type Tower = {
  id: string
  name: string
  code: string
  projectId: string
  heroImage: string
  hotspot: readonly Point[]
  overlay?: TowerOverlay
  websiteUrl?: string
  floors: number
  availableUnits: number | null
  handover: string
  views: readonly ViewTag[]
  description: string
  unitIds: readonly string[]
  placeholder?: boolean
}

export type SceneHotspot = {
  id: string
  targetSceneId: string
  yaw: number
  pitch?: number
  label: string
}

/** Camera the 360° opens on; `null` lets the viewer pick its default framing. */
export type SceneView = {
  yaw: number
  pitch: number
  zoom: number | null
}

export type Scene = {
  id: string
  kind: 'panorama'
  src: string
  preview: string
  title: string
  roomId?: string
  caption: string
  hotspots: readonly SceneHotspot[]
  defaultView: SceneView | null
}

export type PlanHotspot = {
  x: number
  y: number
  label: string
}

export type Room = {
  id: string
  label: string
  shortLabel: string
  sceneIds: readonly string[]
  planHotspot: PlanHotspot
}

/** A labelled point on the project's aerial, in percent of the image. */
export type AmenityMarker = {
  x: number
  y: number
  /** Shown on the plan; defaults to the amenity's name. */
  label?: string
}

export type Amenity = {
  id: string
  name: string
  category: 'exterior' | 'interior'
  /** Sub-section of the amenities panel, e.g. "Promenade". */
  group?: string | null
  /** Where the amenity sits on the project's aerial; absent keeps it off the plan. */
  hotspot?: AmenityMarker | null
  /** Set when the amenity belongs to one tower; empty means every tower of the project. */
  towerId: string | null
  sceneId: string
  thumbnail: string
  description: string
}

export type UnitStatus = 'available' | 'reserved' | 'sold' | 'coming_soon'

export type Unit = {
  id: string
  towerId: string
  code: string
  type: string
  floor: string
  status: UnitStatus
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
  views: readonly string[]
  planImage: string
  planAspect: number
  rooms: readonly Room[]
  scenes: readonly string[]
  firstSceneId: string
}

export type Project = {
  id: string
  slug: string
  name: string
  location: string
  city: string
  district: string
  towers: number
  availableUnits: number
  handover: string
  coordinates: string
}

export type Masterplan = {
  image: string
  video?: string
  poster?: string
}

export type ViewFilterOption = {
  id: 'all' | ViewTag
  label: string
}

/**
 * A pre-rendered move: `count` frames played at `fps`. Generated sequences sit in
 * a numbered folder; an uploaded clip carries its frame URLs explicitly.
 */
export type FrameSequenceManifest = {
  version: 1
  width: number
  height: number
  fps: number
  count: number
  /** Absolute (or site-relative) URLs, when the frames are not `NNN.webp` files. */
  frames?: readonly string[]
}

/** A camera move between two screens, with the video that plays it. */
export type TransitionClip = {
  id: string
  /** Set when the clip enters or leaves a specific exterior amenity. */
  amenityId: string | null
  /** Set when the clip was authored for one tower; null covers every tower. */
  towerId: string | null
  fromView: string
  toView: string
  videoBase: string
  poster: string
  label: string
  caption: string
  /** Set when the clip was split into a frame sequence (see `frameSplit.ts`). */
  frames?: FrameSequenceManifest | null
}

export type ProjectBundle = {
  project: Project
  masterplan: Masterplan
  towers: readonly Tower[]
  amenities: readonly Amenity[]
  transitionClips: readonly TransitionClip[]
  filters: readonly ViewFilterOption[]
}

export type GlobeProject = {
  id: string
  slug: string
  name: string
  address: string
  /** Hero image used by the discovery popup card. */
  image: string
  city: string
  country: string
  countryCode: string
  coordinates: readonly [number, number]
  route: string
}

export type GlobeCountry = {
  id: string
  slug: string
  name: string
  isoCode: string
  coordinates: readonly [number, number]
  zoom: number
  projects: readonly GlobeProject[]
}
