import type { FeatureCollection, Polygon } from 'geojson'
import { projectHref } from '../../lib/projectRoutes'
import type { GlobeCountry, GlobeProject } from '../../data/types'

export type { GlobeCountry, GlobeProject }

export type GlobeView = {
  center: [number, number]
  zoom: number
  pitch: number
  bearing: number
}

/** Fixture-mode country. The API serves the same shape from `/v1/countries`. */
export const uae: GlobeCountry = {
  id: 'uae',
  slug: 'uae',
  name: 'United Arab Emirates',
  isoCode: 'AE',
  coordinates: [54.0, 23.9],
  zoom: 5.6,
  projects: [],
}

export const makersDistrict: GlobeProject = {
  id: 'makers-district',
  slug: 'makers-district',
  name: 'Makers District',
  address: 'Makers District Al Reem Island, Abu Dhabi, UAE',
  image: '/media/masterplan/master-plan-view-1920.webp',
  city: 'Abu Dhabi',
  country: 'United Arab Emirates',
  countryCode: 'AE',
  coordinates: [54.41129199179293, 24.50458480971878],
  route: projectHref(),
}

export const uaeWithProjects: GlobeCountry = { ...uae, projects: [makersDistrict] }

export const initialGlobeView: GlobeView = {
  center: [54.0, 23.9],
  zoom: 3.1,
  pitch: 0,
  bearing: 0,
}

export const uaeFocusView: GlobeView = {
  center: [54.37, 24.45],
  zoom: 5.6,
  pitch: 0,
  bearing: 0,
}

/** Camera framing for a country marker on the globe. */
export function countryFocusViewFor(country: Pick<GlobeCountry, 'coordinates' | 'zoom'>): GlobeView {
  return {
    center: [country.coordinates[0], country.coordinates[1]],
    zoom: country.zoom,
    pitch: uaeFocusView.pitch,
    bearing: uaeFocusView.bearing,
  }
}

export const projectFocusView: GlobeView = {
  center: [...makersDistrict.coordinates],
  zoom: 16.8,
  pitch: 58,
  bearing: -24,
}

/** Camera framing for any project the globe marker can select. */
export function projectFocusViewFor(project: Pick<GlobeProject, 'coordinates'>): GlobeView {
  return {
    ...projectFocusView,
    center: [project.coordinates[0], project.coordinates[1]],
  }
}

type MassingProperties = {
  height: number
  base?: number
  color: string
}

type MassingBlock = {
  dx: number
  dy: number
  halfWidth: number
  halfDepth: number
  height: number
  rotation: number
  color: string
  base?: number
}

function rotatedRing(
  longitude: number,
  latitude: number,
  halfWidth: number,
  halfDepth: number,
  rotation: number,
): [number, number][] {
  const angle = (rotation * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return [
    [-halfWidth, -halfDepth],
    [halfWidth, -halfDepth],
    [halfWidth, halfDepth],
    [-halfWidth, halfDepth],
    [-halfWidth, -halfDepth],
  ].map(
    ([x, y]) => [longitude + x * cos - y * sin, latitude + x * sin + y * cos] as [number, number],
  )
}

function massingFeature(
  longitude: number,
  latitude: number,
  block: MassingBlock,
): FeatureCollection<Polygon, MassingProperties>['features'][number] {
  return {
    type: 'Feature',
    properties: {
      height: block.height,
      color: block.color,
      ...(block.base === undefined ? {} : { base: block.base }),
    },
    geometry: {
      type: 'Polygon',
      coordinates: [
        rotatedRing(
          longitude + block.dx,
          latitude + block.dy,
          block.halfWidth,
          block.halfDepth,
          block.rotation,
        ),
      ],
    },
  }
}

/**
 * Placeholder district massing for Makers District.
 *
 * The pilot has no architectural GLB/GLTF, so this is a deliberately simple
 * white fill-extrusion cluster covering the project block. Replace it with the
 * final model when the architectural model is available.
 */
export function projectMassing(project: GlobeProject): FeatureCollection<Polygon, MassingProperties> {
  const [longitude, latitude] = project.coordinates
  const white = '#ffffff'
  const warmWhite = '#f7f4ed'
  const podiumWhite = '#f1ede4'

  const podiumBlocks: MassingBlock[] = [
    {
      dx: 0.0002,
      dy: 0,
      halfWidth: 0.0028,
      halfDepth: 0.0019,
      height: 10,
      rotation: 4,
      color: podiumWhite,
    },
    {
      dx: -0.00235,
      dy: 0.00055,
      halfWidth: 0.0009,
      halfDepth: 0.00055,
      height: 8,
      rotation: -12,
      color: warmWhite,
    },
    {
      dx: 0.00245,
      dy: -0.0008,
      halfWidth: 0.00095,
      halfDepth: 0.00055,
      height: 7,
      rotation: 14,
      color: warmWhite,
    },
    {
      dx: 0.0002,
      dy: -0.00175,
      halfWidth: 0.00105,
      halfDepth: 0.00034,
      height: 16,
      rotation: 4,
      color: white,
    },
  ]

  const towers: MassingBlock[] = [
    {
      dx: 0.00035,
      dy: 0.0002,
      halfWidth: 0.00078,
      halfDepth: 0.00058,
      height: 158,
      rotation: 10,
      color: white,
    },
    {
      dx: -0.00175,
      dy: 0.0004,
      halfWidth: 0.00062,
      halfDepth: 0.00048,
      height: 126,
      rotation: -18,
      color: warmWhite,
    },
    {
      dx: 0.0019,
      dy: 0.0003,
      halfWidth: 0.00064,
      halfDepth: 0.00048,
      height: 136,
      rotation: 18,
      color: white,
    },
    {
      dx: -0.0012,
      dy: -0.0012,
      halfWidth: 0.00055,
      halfDepth: 0.00043,
      height: 104,
      rotation: -10,
      color: white,
    },
    {
      dx: 0.0014,
      dy: -0.00125,
      halfWidth: 0.00056,
      halfDepth: 0.00044,
      height: 112,
      rotation: 25,
      color: warmWhite,
    },
    {
      dx: 0.0002,
      dy: 0.00145,
      halfWidth: 0.0005,
      halfDepth: 0.0004,
      height: 92,
      rotation: 3,
      color: white,
    },
    {
      dx: -0.00265,
      dy: 0.0012,
      halfWidth: 0.00045,
      halfDepth: 0.00038,
      height: 84,
      rotation: -24,
      color: white,
    },
  ]

  const roofCaps: MassingBlock[] = towers.map((tower) => ({
    dx: tower.dx,
    dy: tower.dy,
    halfWidth: tower.halfWidth * 0.44,
    halfDepth: tower.halfDepth * 0.7,
    height: tower.height + 3,
    base: tower.height,
    rotation: tower.rotation,
    color: white,
  }))

  const spire: MassingBlock = {
    dx: 0.00035,
    dy: 0.0002,
    halfWidth: 0.00012,
    halfDepth: 0.00012,
    height: 182,
    base: 161,
    rotation: 10,
    color: white,
  }

  const blocks = [...podiumBlocks, ...towers, ...roofCaps, spire]

  return {
    type: 'FeatureCollection',
    features: blocks.map((block) => massingFeature(longitude, latitude, block)),
  }
}
