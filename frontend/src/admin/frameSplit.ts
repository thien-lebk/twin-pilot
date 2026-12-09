import { upload as uploadToBlob } from '@vercel/blob/client'
import type { FrameSequenceManifest } from '../data/types'
import {
  mediaConfig,
  uploadEndpoint,
  uploadMedia,
  uploadSession,
  type MediaStorageConfig,
} from '../lib/adminApi'

/**
 * Frames per second sampled out of the uploaded clip. The clip is played back at
 * `PLAYBACK_FPS`, so sampling lower than that shortens the move (see
 * `scripts/build-media.mjs`, which splits the bundled clips the same way).
 */
const SAMPLE_FPS = 15
const PLAYBACK_FPS = 30
/**
 * Frames are rendered at the clip's own width, never upscaled and never wider
 * than this: an 8K master would otherwise ship 2 MB per frame. 1920 keeps a
 * 1080p upload at 1080p, which is what the player can afford to decode at 30 fps.
 */
const MAX_WIDTH = 1920
const QUALITY = 0.7
/** Uploads are small and many; a few in flight keeps the editor responsive. */
const UPLOAD_CONCURRENCY = 4

export type SplitProgress = {
  phase: 'extract' | 'upload'
  done: number
  total: number
}

type SplitOptions = {
  /** File-name stem used to name the uploaded frames. */
  slug: string
  onProgress?: (progress: SplitProgress) => void
}

function seekTo(video: HTMLVideoElement, time: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const settle = () => {
      video.removeEventListener('seeked', settle)
      video.removeEventListener('error', fail)
      resolve()
    }
    const fail = () => {
      video.removeEventListener('seeked', settle)
      video.removeEventListener('error', fail)
      reject(new Error('The clip could not be decoded'))
    }
    if (Math.abs(video.currentTime - time) < 0.001 && video.readyState >= 2) {
      resolve()
      return
    }
    video.addEventListener('seeked', settle)
    video.addEventListener('error', fail)
    video.currentTime = time
  })
}

export async function extractFrames(file: File, onProgress?: SplitOptions['onProgress']) {
  const url = URL.createObjectURL(file)
  const video = document.createElement('video')
  video.preload = 'auto'
  video.muted = true
  video.playsInline = true
  video.src = url

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve()
      video.onerror = () => reject(new Error('This browser cannot decode the clip'))
    })

    const duration = video.duration
    if (!Number.isFinite(duration) || duration <= 0) throw new Error('The clip has no duration')

    const count = Math.max(2, Math.round(duration * SAMPLE_FPS))
    const sourceWidth = video.videoWidth || MAX_WIDTH
    const width = Math.min(MAX_WIDTH, sourceWidth)
    const height = Math.round((width * (video.videoHeight || width * 0.5625)) / sourceWidth)

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('This browser cannot draw frames')

    const lastFrame = Math.max(0, duration - 0.04)
    const frames: Blob[] = []
    for (let index = 0; index < count; index += 1) {
      await seekTo(video, Math.min(index / SAMPLE_FPS, lastFrame))
      context.drawImage(video, 0, 0, width, height)
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/webp', QUALITY),
      )
      if (!blob) throw new Error('This browser cannot encode WebP frames')
      frames.push(blob)
      onProgress?.({ phase: 'extract', done: index + 1, total: count })
    }

    return { frames, width, height, count }
  } finally {
    URL.revokeObjectURL(url)
  }
}

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Could not read the frame'))
    reader.readAsDataURL(blob)
  })
}

async function uploadFrame(
  blob: Blob,
  filename: string,
  config: MediaStorageConfig,
  token: string | null,
): Promise<string> {
  if (!token) {
    const dataUrl = await readAsDataUrl(blob)
    const result = await uploadMedia({ filename, dataUrl })
    return result.asset.url
  }

  const uploaded = await uploadToBlob(filename, blob, {
    access: config.access ?? 'public',
    handleUploadUrl: uploadEndpoint(),
    headers: { authorization: `Bearer ${token}` },
    contentType: 'image/webp',
  })

  // A private store rejects anonymous reads, so `blob.url` is not what the site
  // can load: the frames go through this API instead. They are the content of one
  // clip, not library assets, so no MediaAsset row is created — a 76-frame clip
  // would otherwise bury the media library.
  if (config.access !== 'private') return uploaded.url
  return `/v1/media/blob/${uploaded.pathname}`
}

/**
 * Splits an uploaded clip into the frame sequence the transition player wants,
 * in the editor's browser, and stores the frames with the rest of the media.
 * Returns the manifest the clip record keeps — the site then plays the move from
 * frames instead of seeking a video.
 */
export async function splitClipIntoFrames(
  file: File,
  { slug, onProgress }: SplitOptions,
): Promise<FrameSequenceManifest> {
  const { frames, width, height, count } = await extractFrames(file, onProgress)
  const config = await mediaConfig()
  const token = config.storage === 'blob' ? (await uploadSession()).token : null

  const urls: string[] = Array.from({ length: frames.length }, () => '')
  let next = 0
  let done = 0
  const worker = async () => {
    while (next < frames.length) {
      const index = next
      next += 1
      const filename = `${slug}-frames-${String(index + 1).padStart(3, '0')}.webp`
      urls[index] = await uploadFrame(frames[index], filename, config, token)
      done += 1
      onProgress?.({ phase: 'upload', done, total: frames.length })
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(UPLOAD_CONCURRENCY, frames.length) }, () => worker()),
  )

  return { version: 1, width, height, fps: PLAYBACK_FPS, count, frames: urls }
}
