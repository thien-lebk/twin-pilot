import { describe, expect, it } from 'vitest'
import { frameSequenceFor, frameUrl } from '../lib/frameSequence'

const manifest = {
  version: 1 as const,
  width: 1280,
  height: 720,
  fps: 30,
  count: 2,
  frames: ['https://blob.example/clip-frames-001.webp', 'https://blob.example/clip-frames-002.webp'],
}

describe('frameSequenceFor', () => {
  it('points a generated clip at its -frames folder', () => {
    expect(frameSequenceFor('/media/transitions/master-to-tower')).toEqual({
      base: '/media/transitions/master-to-tower-frames',
      manifest: null,
      reverse: false,
    })
  })

  it('replays the forward folder backwards for a reverse clip', () => {
    expect(frameSequenceFor('/media/transitions/master-to-tower-reverse')).toMatchObject({
      base: '/media/transitions/master-to-tower-frames',
      reverse: true,
    })
  })

  it('keeps a -reverse clip backwards even when the journey says forwards', () => {
    // The seeded reverse clips are their own rows, so their journey passes
    // `reverse: false`; the base still has to play from the end.
    expect(frameSequenceFor('/media/transitions/master-to-tower-reverse', null, false)).toMatchObject({
      reverse: true,
      base: '/media/transitions/master-to-tower-frames',
    })
    expect(frameSequenceFor('/media/transitions/master-to-tower-reverse')).toMatchObject({
      reverse: true,
    })
  })

  it('uses the manifest a clip split in the CMS carries', () => {
    expect(frameSequenceFor('https://blob.example/clip.mp4', manifest)).toEqual({
      base: 'https://blob.example/clip.mp4',
      manifest,
      reverse: false,
    })
  })

  it('ignores an empty manifest and keeps a single file on the video path', () => {
    expect(frameSequenceFor('https://blob.example/clip.mp4', { ...manifest, count: 0 })).toBeNull()
    expect(frameSequenceFor('https://blob.example/clip.mp4')).toBeNull()
  })
})

describe('frameUrl', () => {
  it('falls back to numbered files in the folder', () => {
    expect(frameUrl('/media/transitions/x-frames', { ...manifest, frames: undefined }, 4)).toBe(
      '/media/transitions/x-frames/005.webp',
    )
  })

  it('prefers the URLs the manifest lists', () => {
    expect(frameUrl('/media/transitions/x-frames', manifest, 1)).toBe(
      'https://blob.example/clip-frames-002.webp',
    )
  })
})
