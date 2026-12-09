import type { Amenity, Scene } from './types'

function interiorScene(
  id: string,
  title: string,
  roomId: string,
  caption: string,
  hotspots: Scene['hotspots'],
  defaultView: Scene['defaultView'] = null,
): Scene {
  return {
    id,
    kind: 'panorama',
    src: `/media/panoramas/${id}-4096.webp`,
    preview: `/media/panoramas/${id}-1024.webp`,
    title,
    roomId,
    caption,
    hotspots,
    defaultView,
  }
}

export const interiorScenes: readonly Scene[] = [
  interiorScene(
    '2bhk-01',
    'Living room',
    'living',
    'Double-height glazing opens the living room to the balcony and the sea beyond.',
    [
      { id: 'living-to-kitchen', targetSceneId: '2bhk-03', yaw: -110, label: 'Kitchen & dining' },
      { id: 'living-to-lobby', targetSceneId: '2bhk-06', yaw: -14, label: 'Lobby' },
    ],
  ),
  interiorScene(
    '2bhk-02',
    'Living room — sunset view',
    'living',
    'A second view of the living room, framed by the balcony edge and the evening skyline.',
    [
      { id: 'living2-to-kitchen', targetSceneId: '2bhk-03', yaw: 14, label: 'Kitchen & dining' },
      { id: 'living2-to-lobby', targetSceneId: '2bhk-06', yaw: -14, label: 'Lobby' },
    ],
  ),
  interiorScene(
    '2bhk-03',
    'Kitchen & dining',
    'kitchen-dining',
    'An open kitchen and dining table sit between the living space and the entry lobby.',
    [
      { id: 'kitchen-to-living', targetSceneId: '2bhk-01', yaw: 74, label: 'Living room' },
      { id: 'kitchen-to-lobby', targetSceneId: '2bhk-06', yaw: -184, label: 'Lobby' },
    ],
  ),
  interiorScene('2bhk-04', 'Bathroom', 'bath', 'Stone, brushed metal and a walk-in shower in the primary bathroom.', [
    { id: 'bath-to-master', targetSceneId: '2bhk-09', yaw: 0, label: 'Master bedroom' },
    { id: 'bath-to-lobby', targetSceneId: '2bhk-06', yaw: 14, label: 'Lobby' },
  ]),
  interiorScene(
    '2bhk-05',
    'Bathroom — vanity',
    'bath',
    'A detailed view of the vanity and shower in the second bathroom.',
    [
      { id: 'bath2-to-bedroom2', targetSceneId: '2bhk-10', yaw: 14, label: 'Bedroom 2' },
      { id: 'bath2-to-lobby', targetSceneId: '2bhk-06', yaw: -14, label: 'Lobby' },
    ],
  ),
  interiorScene('2bhk-06', 'Lobby', 'lobby', 'The entry lobby links the living space to the bedrooms and bathrooms.', [
    { id: 'lobby-to-living', targetSceneId: '2bhk-01', yaw: 14, label: 'Living room' },
    { id: 'lobby-to-master', targetSceneId: '2bhk-09', yaw: -14, label: 'Master bedroom' },
  ]),
  interiorScene(
    '2bhk-07',
    'Lobby — passage',
    'lobby',
    'A closer view along the lobby passage toward the private rooms.',
    [
      { id: 'lobby2-to-living', targetSceneId: '2bhk-01', yaw: 14, label: 'Living room' },
      { id: 'lobby2-to-master', targetSceneId: '2bhk-09', yaw: -14, label: 'Master bedroom' },
    ],
  ),
  interiorScene(
    '2bhk-08',
    'Lobby — balcony access',
    'lobby',
    'The lobby opens onto the balcony, with the living room to one side.',
    [
      { id: 'lobby3-to-living', targetSceneId: '2bhk-01', yaw: 14, label: 'Living room' },
      { id: 'lobby3-to-bedroom2', targetSceneId: '2bhk-10', yaw: -14, label: 'Bedroom 2' },
    ],
  ),
  interiorScene(
    '2bhk-09',
    'Master bedroom',
    'master',
    'The master bedroom faces the sea, with a soft neutral palette and built-in joinery.',
    [
      { id: 'master-to-bath', targetSceneId: '2bhk-04', yaw: 14, label: 'Bathroom' },
      { id: 'master-to-bedroom2', targetSceneId: '2bhk-10', yaw: -14, label: 'Bedroom 2' },
    ],
  ),
  interiorScene(
    '2bhk-10',
    'Bedroom 2',
    'bedroom-2',
    'A second bedroom with a view toward the promenade and the city beyond.',
    [
      { id: 'bedroom2-to-master', targetSceneId: '2bhk-09', yaw: 14, label: 'Master bedroom' },
      { id: 'bedroom2-to-bath', targetSceneId: '2bhk-05', yaw: -14, label: 'Bathroom' },
    ],
  ),
  interiorScene(
    '2bhk-11',
    'Bathroom — guest',
    'bath',
    'The guest bathroom continues the stone and brushed-metal language.',
    [
      { id: 'bath3-to-master', targetSceneId: '2bhk-09', yaw: 0, label: 'Master bedroom' },
      { id: 'bath3-to-lobby', targetSceneId: '2bhk-06', yaw: 14, label: 'Lobby' },
    ],
  ),
  interiorScene(
    '2bhk-12',
    'Master bedroom — reading corner',
    'master',
    'A quiet reading corner in the master bedroom, beside the full-height window.',
    [
      { id: 'master2-to-bath', targetSceneId: '2bhk-04', yaw: 14, label: 'Bathroom' },
      { id: 'master2-to-lobby', targetSceneId: '2bhk-06', yaw: -14, label: 'Lobby' },
    ],
  ),
  interiorScene(
    '2bhk-13',
    'Bedroom 2 — morning light',
    'bedroom-2',
    'Morning light across the second bedroom, with the lobby beyond.',
    [
      { id: 'bedroom2b-to-master', targetSceneId: '2bhk-09', yaw: 14, label: 'Master bedroom' },
      { id: 'bedroom2b-to-lobby', targetSceneId: '2bhk-06', yaw: -14, label: 'Lobby' },
    ],
  ),
]

export const exteriorScenes: readonly Scene[] = [
  {
    id: 'pool',
    kind: 'panorama',
    src: '/media/panoramas/pool-4096.webp',
    preview: '/media/panoramas/pool-2048.webp',
    title: 'Pool deck',
    caption: 'The pool terrace sits between the towers, framed by palms and the waterfront.',
    hotspots: [{ id: 'pool-to-promenade', targetSceneId: 'promenade', yaw: 14, label: 'Promenade' }],
    defaultView: { yaw: 14, pitch: -4, zoom: 48 },
  },
  {
    id: 'promenade',
    kind: 'panorama',
    src: '/media/panoramas/promenade-4096.webp',
    preview: '/media/panoramas/promenade-2048.webp',
    title: 'Promenade',
    caption: 'A waterfront promenade connects the towers, the pool deck and the public realm.',
    hotspots: [{ id: 'promenade-to-pool', targetSceneId: 'pool', yaw: -14, label: 'Pool deck' }],
    defaultView: null,
  },
]

export const allScenes: readonly Scene[] = [...exteriorScenes, ...interiorScenes]

export function getScene(id: string | undefined): Scene | undefined {
  return allScenes.find((scene) => scene.id === id)
}

export const amenities: readonly Amenity[] = [
  {
    id: 'pool',
    name: 'Pool deck',
    category: 'exterior',
    group: 'Beach & Dune Park',
    // On the water side of the plan, south of the towers.
    hotspot: { x: 46, y: 68 },
    towerId: null,
    sceneId: 'pool',
    thumbnail: '/media/cards/pool-card-960.webp',
    description: 'A 360° view of the pool terrace and its planting.',
  },
  {
    id: 'promenade',
    name: 'Promenade',
    category: 'exterior',
    group: 'Promenade',
    hotspot: { x: 63, y: 55 },
    towerId: null,
    sceneId: 'promenade',
    thumbnail: '/media/cards/promenade-card-960.webp',
    description: 'A 360° view along the waterfront promenade.',
  },
  {
    id: '2bhk-tour',
    name: '2BHK Type 1A',
    category: 'interior',
    towerId: 'sunstone',
    sceneId: '2bhk-01',
    thumbnail: '/media/floorplans/2bhk-type-1a-1024.webp',
    description: 'Step inside the 126.96 m² two-bedroom apartment.',
  },
]

export function getAmenity(id: string | undefined): Amenity | undefined {
  return amenities.find((amenity) => amenity.id === id)
}
