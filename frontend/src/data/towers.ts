import { pixelDistrictOverlay, sunstoneOverlay } from './masterPlanPaths'
import type { Tower } from './types'

const heroImage = '/media/towers/tower-view-3840.webp'

export const towers: readonly Tower[] = [
  {
    id: 'sunstone',
    name: 'Sunstone',
    code: 'Tower 01',
    projectId: 'the-artery',
    heroImage,
    overlay: sunstoneOverlay,
    hotspot: [
      [0.572, 0.548],
      [0.612, 0.522],
      [0.641, 0.552],
      [0.646, 0.658],
      [0.629, 0.716],
      [0.59, 0.721],
      [0.568, 0.652],
    ],
    floors: 42,
    availableUnits: null,
    handover: '2027',
    views: ['sea', 'pool'],
    description:
      'A waterfront address at The Artery, with direct access to the promenade and the pool deck. Unit inventory is configured in the pilot data layer.',
    unitIds: ['unit-2br-1a-1504', 'unit-2br-1a-1506'],
  },
  {
    id: 'pixel-district',
    name: 'Pixel District',
    code: 'Tower 02',
    projectId: 'the-artery',
    heroImage,
    overlay: pixelDistrictOverlay,
    websiteUrl: 'https://www.imkan.ae/projects/pixel',
    hotspot: [
      [0.651, 0.527],
      [0.693, 0.505],
      [0.719, 0.54],
      [0.722, 0.648],
      [0.704, 0.707],
      [0.667, 0.712],
      [0.647, 0.64],
    ],
    floors: 38,
    availableUnits: null,
    handover: '2027',
    views: ['heritage', 'partial-sea'],
    description:
      'A landmark tower facing the heritage district, with a mix of sea and city outlooks. Inventory details are pending in the pilot data layer.',
    unitIds: [],
  },
  // {
  //   id: 'tower-03',
  //   name: 'Tower 03',
  //   code: 'Tower 03',
  //   projectId: 'the-artery',
  //   heroImage,
  //   hotspot: [
  //     [0.731, 0.545],
  //     [0.772, 0.521],
  //     [0.798, 0.556],
  //     [0.8, 0.662],
  //     [0.782, 0.722],
  //     [0.744, 0.717],
  //     [0.725, 0.648],
  //   ],
  //   floors: 36,
  //   availableUnits: null,
  //   handover: '2027',
  //   views: ['sea'],
  //   description:
  //     'Placeholder tower. The name, floor count and availability should be replaced when the client supplies the tower schedule.',
  //   unitIds: [],
  //   placeholder: true,
  // },
  // {
  //   id: 'tower-04',
  //   name: 'Tower 04',
  //   code: 'Tower 04',
  //   projectId: 'the-artery',
  //   heroImage,
  //   hotspot: [
  //     [0.808, 0.56],
  //     [0.849, 0.536],
  //     [0.876, 0.571],
  //     [0.879, 0.677],
  //     [0.861, 0.737],
  //     [0.823, 0.732],
  //     [0.804, 0.663],
  //   ],
  //   floors: 34,
  //   availableUnits: null,
  //   handover: '2027',
  //   views: ['pool', 'partial-sea'],
  //   description:
  //     'Placeholder tower. The name, floor count and availability should be replaced when the client supplies the tower schedule.',
  //   unitIds: [],
  //   placeholder: true,
  // },
  // {
  //   id: 'tower-05',
  //   name: 'Tower 05',
  //   code: 'Tower 05',
  //   projectId: 'the-artery',
  //   heroImage,
  //   hotspot: [
  //     [0.877, 0.585],
  //     [0.914, 0.561],
  //     [0.939, 0.596],
  //     [0.942, 0.702],
  //     [0.924, 0.762],
  //     [0.886, 0.757],
  //     [0.868, 0.688],
  //   ],
  //   floors: 32,
  //   availableUnits: null,
  //   handover: '2027',
  //   views: ['heritage', 'sea'],
  //   description:
  //     'Placeholder tower. The name, floor count and availability should be replaced when the client supplies the tower schedule.',
  //   unitIds: [],
  //   placeholder: true,
  // },
]

export function getTower(id: string | undefined): Tower | undefined {
  return towers.find((tower) => tower.id === id)
}
