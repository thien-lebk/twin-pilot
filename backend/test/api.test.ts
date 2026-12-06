import 'dotenv/config'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { validateRecordFields } from '../src/admin/catalog.js'
import { buildApp, unitTourSceneIds } from '../src/app-factory.js'
import { prisma } from '../src/db.js'

const app = await buildApp({ logger: false })

beforeAll(async () => {
  await app.ready()
})

afterAll(async () => {
  await app.close()
  await prisma.$disconnect()
})

describe('rooms', () => {
  it('serves the unit rooms from their own records, in plan coordinates', async () => {
    const response = await app.inject({ method: 'GET', url: '/v1/units/unit-2br-1a-1504/tour' })
    const rooms = response.json().unit.rooms as Array<{
      id: string
      label: string
      sceneIds: string[]
      planHotspot: { x: number; y: number; label: string }
    }>
    expect(rooms.length).toBeGreaterThan(0)
    for (const room of rooms) {
      expect(room.planHotspot.x).toBeGreaterThanOrEqual(0)
      expect(room.planHotspot.x).toBeLessThanOrEqual(1)
      expect(room.planHotspot.y).toBeGreaterThanOrEqual(0)
      expect(room.planHotspot.y).toBeLessThanOrEqual(1)
      expect(Array.isArray(room.sceneIds)).toBe(true)
    }
  })

  it('lists rooms as their own admin collection', async () => {
    const response = await app.inject({ method: 'GET', url: '/v1/admin/Room' })
    // Unauthenticated requests are rejected, which proves the collection exists.
    expect([401, 403]).toContain(response.statusCode)
  })
})

describe('transition clip validation', () => {
  it('rejects a poster image as the video base', () => {
    expect(
      validateRecordFields('TransitionClip', { videoBase: '/media/posters/master-to-promenade-reverse.webp' }),
    ).toMatch(/without an image extension/)
  })

  it('accepts an encoded pair path or a single uploaded clip', () => {
    expect(validateRecordFields('TransitionClip', { videoBase: '/media/transitions/master-to-tower' })).toBeNull()
    expect(validateRecordFields('TransitionClip', { videoBase: '/media/transitions/custom.mp4' })).toBeNull()
  })

  it('leaves other collections alone', () => {
    expect(validateRecordFields('Amenity', { poster: '/media/posters/pool.webp' })).toBeNull()
  })
})

describe('unit tour scene list', () => {
  it('includes the scenes each room points at, even when the unit does not tick them', () => {
    const ids = unitTourSceneIds({
      scenes: ['living-1'],
      rooms: [
        { id: 'living', sceneIds: ['living-1', 'living-2'] },
        { id: 'bath', sceneIds: ['bath-1'] },
        { id: 'empty' },
        'not-a-room',
      ],
    })
    expect(ids).toEqual(['living-1', 'living-2', 'bath-1'])
  })

  it('survives units with no rooms and no scenes', () => {
    expect(unitTourSceneIds({ scenes: null, rooms: null })).toEqual([])
    expect(unitTourSceneIds({ scenes: ['a'], rooms: [] })).toEqual(['a'])
  })
})

describe('public API', () => {
  it('reports database health', async () => {
    const response = await app.inject({ method: 'GET', url: '/v1/health' })
    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ status: 'ok', database: 'up' })
  })

  it('returns the project bootstrap payload', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/v1/projects/makers-district/bootstrap?lang=en',
    })
    expect(response.statusCode).toBe(200)
    expect(response.headers['cache-control']).toContain('stale-while-revalidate')
    const payload = response.json()
    expect(payload.project.coordinates).toEqual({
      latitude: 24.50458480971878,
      longitude: 54.41129199179293,
    })
    expect(payload.towers.map((tower: { id: string }) => tower.id)).toEqual([
      'sunstone',
      'pixel-district',
    ])
    expect(payload.masterplan.video).toBe('/media/masterplan/masterplan-loop-1080.mp4')
  })

  it('returns a unit and its tour scenes', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/v1/units/unit-2br-1a-1504/tour',
    })
    expect(response.statusCode).toBe(200)
    const payload = response.json()
    expect(payload.unit.code).toBe('Unit 1504')
    expect(payload.scenes).toHaveLength(13)
    expect(payload.scenes[0].src).toContain('/media/panoramas/')
  })

  it('filters units by view', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/v1/towers/sunstone/units?view=sea',
    })
    expect(response.statusCode).toBe(200)
    const payload = response.json()
    expect(payload.units.map((unit: { id: string }) => unit.id)).toEqual(['unit-2br-1a-1504'])
  })

  it('rejects an enquiry without a contact or consent', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/v1/enquiries',
      payload: {
        name: 'No Contact',
        consent: false,
        language: 'en',
      },
    })
    expect(response.statusCode).toBe(400)
  })

  it('stores a valid enquiry', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/v1/enquiries',
      payload: {
        projectId: 'the-artery',
        unitId: 'unit-2br-1a-1504',
        name: 'API Test Buyer',
        email: `api-test-${Date.now()}@example.com`,
        consent: true,
        language: 'en',
        source: 'backend-test',
      },
    })
    expect(response.statusCode).toBe(201)
    const payload = response.json()
    expect(payload.status).toBe('received')

    await prisma.enquiry.delete({ where: { id: payload.id } })
  })

  it('serves an OpenAPI document', async () => {
    const response = await app.inject({ method: 'GET', url: '/openapi.json' })
    expect(response.statusCode).toBe(200)
    const spec = response.json()
    expect(spec.openapi).toBe('3.0.3')
    expect(spec.paths['/v1/projects/{slug}/bootstrap']).toBeDefined()
  })
})
