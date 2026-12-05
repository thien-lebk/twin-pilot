import type { Room, Scene, Unit } from './types'

export const unit2br: Unit = {
  id: 'unit-2br-1a-1504',
  towerId: 'sunstone',
  code: 'Unit 1504',
  type: '2BR Type 1A',
  floor: 'F15',
  status: 'available',
  price: 2450000,
  currency: 'AED',
  bedrooms: 2,
  bathrooms: 2,
  parking: 2,
  areas: {
    saleable: 95.73,
    balcony: 31.23,
    total: 126.96,
  },
  views: ['Sea view', 'Heritage Museum view'],
  planImage: '/media/floorplans/2bhk-type-1a-2048.webp',
  planAspect: 7017 / 9933,
  rooms: [
    {
      id: 'living',
      label: 'Living',
      shortLabel: 'Living',
      sceneIds: ['2bhk-01', '2bhk-02'],
      planHotspot: { x: 0.486, y: 0.301, label: 'Living + dining' },
    },
    {
      id: 'kitchen-dining',
      label: 'Kitchen & dining',
      shortLabel: 'Kitchen',
      sceneIds: ['2bhk-03'],
      planHotspot: { x: 0.258, y: 0.286, label: 'Open kitchen' },
    },
    {
      id: 'master',
      label: 'Master bedroom',
      shortLabel: 'Master',
      sceneIds: ['2bhk-09', '2bhk-12'],
      planHotspot: { x: 0.496, y: 0.51, label: 'Master bedroom' },
    },
    {
      id: 'bedroom-2',
      label: 'Bedroom 2',
      shortLabel: 'Bedroom 2',
      sceneIds: ['2bhk-10', '2bhk-13'],
      planHotspot: { x: 0.506, y: 0.731, label: 'Bedroom 2' },
    },
    {
      id: 'lobby',
      label: 'Lobby',
      shortLabel: 'Lobby',
      sceneIds: ['2bhk-06', '2bhk-07', '2bhk-08'],
      planHotspot: { x: 0.315, y: 0.477, label: 'Corridor' },
    },
    {
      id: 'bath',
      label: 'Bathrooms',
      shortLabel: 'Bath',
      sceneIds: ['2bhk-04', '2bhk-05', '2bhk-11'],
      planHotspot: { x: 0.418, y: 0.467, label: 'Bath' },
    },
  ],
  scenes: [
    '2bhk-01',
    '2bhk-02',
    '2bhk-03',
    '2bhk-04',
    '2bhk-05',
    '2bhk-06',
    '2bhk-07',
    '2bhk-08',
    '2bhk-09',
    '2bhk-10',
    '2bhk-11',
    '2bhk-12',
    '2bhk-13',
  ],
  firstSceneId: '2bhk-01',
}

// A residence saved without 360° scenes: the tour has nothing to show, so the
// unit page must explain that instead of rendering a blank screen.
export const unitNoTour: Unit = {
  ...unit2br,
  id: 'unit-2br-1a-1506',
  code: 'Unit 1506',
  type: '2BR Type 1B',
  floor: 'F14',
  views: ['Pool view'],
  rooms: [],
  scenes: [],
  firstSceneId: '',
}

export const units: readonly Unit[] = [unit2br, unitNoTour]

/**
 * The room a scene belongs to. The room's own `sceneIds` decides, because that
 * is the list the room buttons navigate with; `Scene.roomId` is only a legacy
 * hint that can drift after a room is renamed in the CMS.
 */
export function findSceneRoom(unit: Unit, scene: Scene | null | undefined): Room | null {
  if (!scene) return null
  return (
    unit.rooms.find((room) => room.sceneIds.includes(scene.id)) ??
    unit.rooms.find((room) => room.id === scene.roomId) ??
    null
  )
}

export function getUnit(id: string | undefined): Unit | undefined {
  return units.find((unit) => unit.id === id)
}
