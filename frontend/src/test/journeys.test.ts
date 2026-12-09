import { describe, expect, it } from 'vitest'
import type { TransitionClip } from '../data/types'
import { journeyPoster, resolveJourneyClip } from '../lib/transitionClips'

const base = {
  amenityId: null,
  towerId: null,
  fromView: 'masterplan',
  toView: 'tower',
  videoBase: '/media/transitions/master-to-tower',
  poster: '/media/posters/master-to-tower.webp',
  label: 'Entering',
  caption: '',
} satisfies Omit<TransitionClip, 'id'>

const forward: TransitionClip = { ...base, id: 'master-to-tower' }
const authored: TransitionClip[] = [
  forward,
  { ...base, id: 'master-to-tower-reverse', fromView: 'tower', toView: 'masterplan' },
]

describe('resolveJourneyClip', () => {
  it('uses the clip authored for the direction', () => {
    expect(resolveJourneyClip(authored, 'masterplan', 'tower')).toEqual({
      clip: forward,
      reverse: false,
    })
  })

  it('plays the other direction backwards when only one film exists', () => {
    expect(resolveJourneyClip([forward], 'tower', 'masterplan')).toEqual({
      clip: forward,
      reverse: true,
    })
  })

  it('navigates without a film when neither direction is authored', () => {
    expect(resolveJourneyClip([forward], 'amenity', 'tower', { amenityId: 'pool' })).toBeNull()
  })

  it('keeps the scope when it falls back to the other direction', () => {
    const scoped: TransitionClip[] = [{ ...forward, id: 'sunstone', towerId: 'sunstone' }]
    expect(resolveJourneyClip(scoped, 'tower', 'masterplan', { towerId: 'pixel-district' })).toBeNull()
  })

  it('plays a specific 360° back into itself, not another amenity', () => {
    const promenade: TransitionClip = {
      ...forward,
      id: 'promenade-back',
      fromView: 'amenity',
      toView: 'masterplan',
      amenityId: null,
    }
    expect(resolveJourneyClip([promenade], 'masterplan', 'amenity', { amenityId: 'pool' })).toBeNull()

    const pool: TransitionClip = { ...promenade, id: 'pool-back', amenityId: 'pool' }
    expect(resolveJourneyClip([promenade, pool], 'masterplan', 'amenity', { amenityId: 'pool' })).toEqual({
      clip: pool,
      reverse: true,
    })
  })
})

describe('journeyPoster', () => {
  it('covers a forward move with the clip poster', () => {
    expect(journeyPoster({ clip: forward, reverse: false })).toBe(base.poster)
  })

  it('covers a bundled clip backwards with its reverse still', () => {
    expect(journeyPoster({ clip: forward, reverse: true })).toBe(
      '/media/posters/master-to-tower-reverse.webp',
    )
  })

  it('falls back to the clip poster when there is no reverse still to name', () => {
    const uploaded: TransitionClip = { ...forward, videoBase: 'https://blob.example/clip.mp4' }
    expect(journeyPoster({ clip: uploaded, reverse: true })).toBe(base.poster)
  })

  it('covers a backwards move with the last frame of a split clip', () => {
    const split: TransitionClip = {
      ...forward,
      frames: {
        version: 1,
        width: 1280,
        height: 720,
        fps: 30,
        count: 2,
        frames: ['https://blob.example/001.webp', 'https://blob.example/002.webp'],
      },
    }
    expect(journeyPoster({ clip: split, reverse: true })).toBe('https://blob.example/002.webp')
  })
})
