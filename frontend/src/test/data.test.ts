import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { project, transitionClips, viewFilters } from '../data/project'
import { allScenes, amenities, exteriorScenes, interiorScenes } from '../data/scenes'
import { towers } from '../data/towers'
import { findSceneRoom, unit2br } from '../data/unit'
import { makersDistrict, projectFocusViewFor, projectMassing } from '../features/discovery/discoveryData'
import { projectHref } from '../lib/projectRoutes'
import { findTransitionClip } from '../lib/transitionClips'

const root = process.cwd()

function publicFile(url: string): string {
  return path.join(root, 'public', url.replace(/^\//, ''))
}

function assetExists(url: string): boolean {
  return fs.existsSync(publicFile(url))
}

describe('pilot data integrity', () => {
  it('has unique tower and scene ids', () => {
    expect(new Set(towers.map((tower) => tower.id)).size).toBe(towers.length)
    expect(new Set(allScenes.map((scene) => scene.id)).size).toBe(allScenes.length)
    expect(new Set(amenities.map((amenity) => amenity.id)).size).toBe(amenities.length)
  })

  it('gives the unit a sales status and a numeric price', () => {
    expect(['available', 'reserved', 'sold', 'coming_soon']).toContain(unit2br.status)
    expect(unit2br.currency).toMatch(/^[A-Z]{3}$/)
    expect(unit2br.price === null || Number.isFinite(unit2br.price)).toBe(true)
  })

  it('keeps every master-plan hotspot inside the stage', () => {
    for (const tower of towers) {
      expect(tower.hotspot.length).toBeGreaterThanOrEqual(3)
      for (const [x, y] of tower.hotspot) {
        expect(x).toBeGreaterThanOrEqual(0)
        expect(x).toBeLessThanOrEqual(1)
        expect(y).toBeGreaterThanOrEqual(0)
        expect(y).toBeLessThanOrEqual(1)
      }
      if (tower.overlay) {
        const { x, y, width, height } = tower.overlay
        expect(x).toBeGreaterThanOrEqual(0)
        expect(y).toBeGreaterThanOrEqual(0)
        expect(width).toBeGreaterThan(0)
        expect(height).toBeGreaterThan(0)
        expect(x + width).toBeLessThanOrEqual(1)
        expect(y + height).toBeLessThanOrEqual(1)
      }
    }
  })

  it('has valid view filters', () => {
    const tags = new Set(viewFilters.map((filter) => filter.id))
    for (const tower of towers) {
      for (const view of tower.views) expect(tags.has(view)).toBe(true)
    }
    expect(tags.has('all')).toBe(true)
    // project.towers is the development total; only some towers are interactive in the pilot.
    expect(project.towers).toBeGreaterThanOrEqual(towers.length)
  })

  it('resolves every scene asset', () => {
    for (const scene of allScenes) {
      expect(assetExists(scene.src), scene.src).toBe(true)
      expect(assetExists(scene.preview), scene.preview).toBe(true)
    }
  })

  it('resolves every scene hotspot target', () => {
    const ids = new Set(allScenes.map((scene) => scene.id))
    for (const scene of allScenes) {
      for (const hotspot of scene.hotspots) {
        expect(ids.has(hotspot.targetSceneId), `${scene.id} → ${hotspot.targetSceneId}`).toBe(true)
      }
    }
  })

  it('resolves tower hero images and amenity thumbnails', () => {
    for (const tower of towers) expect(assetExists(tower.heroImage), tower.heroImage).toBe(true)
    for (const amenity of amenities) expect(assetExists(amenity.thumbnail), amenity.thumbnail).toBe(true)
  })

  it('keeps the unit rooms and scenes in sync', () => {
    const unitSceneIds = new Set(unit2br.scenes)
    expect(unitSceneIds.size).toBe(unit2br.scenes.length)
    expect(interiorScenes.map((scene) => scene.id).sort()).toEqual([...unit2br.scenes].sort())

    const roomSceneIds = new Set(unit2br.rooms.flatMap((room) => [...room.sceneIds]))
    expect([...roomSceneIds].sort()).toEqual([...unit2br.scenes].sort())

    for (const sceneId of unit2br.scenes) {
      expect(
        unit2br.rooms.some((room) => room.sceneIds.includes(sceneId)),
        sceneId,
      ).toBe(true)
    }
    for (const room of unit2br.rooms) {
      expect(room.sceneIds.every((sceneId) => unitSceneIds.has(sceneId))).toBe(true)
      expect(room.planHotspot.x).toBeGreaterThan(0)
      expect(room.planHotspot.x).toBeLessThan(1)
      expect(room.planHotspot.y).toBeGreaterThan(0)
      expect(room.planHotspot.y).toBeLessThan(1)
    }
    expect(unitSceneIds.has(unit2br.firstSceneId)).toBe(true)
    expect(assetExists(unit2br.planImage)).toBe(true)
  })

  it('has the Makers District discovery location and route', () => {
    expect(makersDistrict.coordinates).toEqual([54.41129199179293, 24.50458480971878])
    expect(makersDistrict.address).toBe('Makers District Al Reem Island, Abu Dhabi, UAE')
    expect(makersDistrict.route).toBe('/abu-dhabi/makers-district?lang=en')
  })

  it('frames any project the globe can select', () => {
    const dubai = { coordinates: [55.25607884816449, 25.265050872468997] as const }
    const view = projectFocusViewFor(dubai)
    expect(view.center).toEqual([55.25607884816449, 25.265050872468997])
    expect(view.zoom).toBe(16.8)
    expect(view.pitch).toBe(58)
    // The shared framing must not leak into the default Makers District view.
    expect(projectFocusViewFor(makersDistrict).center).toEqual([54.41129199179293, 24.50458480971878])
  })

  it('builds project routes for any slug', () => {
    expect(projectHref()).toBe('/abu-dhabi/makers-district?lang=en')
    expect(projectHref({ slug: 'dubai-marina' })).toBe('/abu-dhabi/dubai-marina?lang=en')
    expect(projectHref({ slug: 'dubai-marina', tower: 'sunstone' })).toBe(
      '/abu-dhabi/dubai-marina?lang=en&tower=sunstone',
    )
  })

  it('builds a white multi-building Makers District placeholder', () => {
    const massing = projectMassing(makersDistrict)
    expect(massing.features.length).toBeGreaterThan(10)
    expect(
      massing.features.every((feature) => /^#(?:f[0-9a-f]|e[0-9a-f])/i.test(feature.properties.color)),
    ).toBe(true)
    expect(Math.max(...massing.features.map((feature) => feature.properties.height))).toBeGreaterThan(150)
    expect(massing.features.some((feature) => feature.properties.base !== undefined)).toBe(true)
  })

  it('has the looping master-plan video variants', () => {
    expect(assetExists('/media/masterplan/masterplan-loop-1080.mp4')).toBe(true)
    expect(assetExists('/media/masterplan/masterplan-loop-720.mp4')).toBe(true)
  })

  it('has every transition clip, forward and reverse, with its poster', () => {
    for (const clip of transitionClips) {
      const base = clip.videoBase.replace('/media/transitions/', '')
      expect(assetExists(`/media/transitions/${base}-1080.mp4`), base).toBe(true)
      expect(assetExists(`/media/transitions/${base}-720.mp4`), base).toBe(true)
      expect(assetExists(clip.poster), clip.poster).toBe(true)
    }
  })

  it('pairs every amenity journey with a clip, and never borrows another amenity’s', () => {
    const toPool = findTransitionClip(transitionClips, 'tower', 'amenity', 'pool')
    expect(toPool?.id).toBe('tower-to-pool')
    expect(findTransitionClip(transitionClips, 'amenity', 'tower', 'pool')?.id).toBe('tower-to-pool-reverse')
    expect(findTransitionClip(transitionClips, 'amenity', 'masterplan', 'pool')?.id).toBe('master-to-promenade-reverse')

    // A project-wide clip covers every amenity…
    expect(findTransitionClip(transitionClips, 'masterplan', 'amenity', 'promenade')?.id).toBe('master-to-promenade')
    // …but an amenity-bound clip never plays for a different amenity.
    expect(findTransitionClip(transitionClips, 'tower', 'amenity', 'promenade')).toBeNull()
  })

  it('keeps the exterior scenes restricted to the two supplied amenities', () => {
    expect(exteriorScenes.map((scene) => scene.id).sort()).toEqual(['pool', 'promenade'])
  })

  it('resolves a room from the scene list it navigates with, not the legacy scene.roomId', () => {
    const bath = unit2br.rooms.find((room) => room.sceneIds.includes('2bhk-05'))!
    const stale = { ...interiorScenes.find((scene) => scene.id === '2bhk-05')!, roomId: 'bath-vanity' }
    expect(findSceneRoom(unit2br, stale)?.id).toBe(bath.id)

    // A scene no room lists must not be reported as the first room.
    const orphan = { ...stale, id: 'unlisted', roomId: 'nowhere' }
    expect(findSceneRoom(unit2br, orphan)).toBeNull()
    expect(findSceneRoom(unit2br, null)).toBeNull()
  })

  it('opens a 360° at the authored default view when the scene has one', () => {
    expect(exteriorScenes.find((scene) => scene.id === 'pool')?.defaultView).toMatchObject({ yaw: 14, pitch: -4 })
    expect(exteriorScenes.find((scene) => scene.id === 'promenade')?.defaultView).toBeNull()
  })
})
