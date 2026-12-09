import type { FrameSequenceManifest } from '../data/types'

export type { FrameSequenceManifest }

export type FrameSequenceSource = {
  /** Directory holding `001.webp`… and `manifest.json`. */
  base: string
  /** A manifest carried by the clip itself; nothing to fetch. */
  manifest: FrameSequenceManifest | null
  /** Return journeys replay the forward frames backwards. */
  reverse: boolean
}

const MEDIA_PREFIX = '/media/transitions/'
const REVERSE_SUFFIX = '-reverse'

/**
 * Where the pre-rendered frames for a clip live. A clip the CMS split carries
 * its own manifest; a generated clip follows the `-frames` folder convention; a
 * clip uploaded as a single file has no sequence and keeps playing as video.
 */
export function frameSequenceFor(
  videoBase: string,
  manifest?: FrameSequenceManifest | null,
  reverse?: boolean,
): FrameSequenceSource | null {
  // A journey can ask for the opposite direction explicitly (then the forward
  // clip's own frames are the frames, played from the end), and a clip authored
  // as `-reverse` is backwards whatever the journey says.
  const backward = Boolean(reverse) || videoBase.endsWith(REVERSE_SUFFIX)
  if (manifest && manifest.count > 0) return { base: videoBase, manifest, reverse: backward }
  if (!videoBase.startsWith(MEDIA_PREFIX)) return null
  const forward = videoBase.endsWith(REVERSE_SUFFIX)
    ? videoBase.slice(0, -REVERSE_SUFFIX.length)
    : videoBase
  return { base: `${forward}-frames`, manifest: null, reverse: backward }
}

export function frameUrl(base: string, manifest: FrameSequenceManifest, index: number): string {
  return manifest.frames?.[index] ?? `${base}/${String(index + 1).padStart(3, '0')}.webp`
}

function isManifest(value: unknown): value is FrameSequenceManifest {
  const manifest = value as Partial<FrameSequenceManifest> | null
  return (
    Boolean(manifest) &&
    manifest!.version === 1 &&
    Number.isFinite(manifest!.width) &&
    Number.isFinite(manifest!.height) &&
    Number(manifest!.fps) > 0 &&
    Number(manifest!.count) > 0
  )
}

const manifests = new Map<string, Promise<FrameSequenceManifest | null>>()

export function loadManifest(base: string): Promise<FrameSequenceManifest | null> {
  const cached = manifests.get(base)
  if (cached) return cached

  const pending = fetch(`${base}/manifest.json`, { cache: 'force-cache' })
    .then(async (response) => {
      if (!response.ok) return null
      const data: unknown = await response.json()
      return isManifest(data) ? data : null
    })
    .catch(() => null)

  manifests.set(base, pending)
  return pending
}

const frames = new Map<string, Promise<Blob | null>>()

export function loadFrame(
  base: string,
  manifest: FrameSequenceManifest,
  index: number,
): Promise<Blob | null> {
  const url = frameUrl(base, manifest, index)
  const cached = frames.get(url)
  if (cached) return cached

  const pending = fetch(url, { cache: 'force-cache' })
    .then((response) => (response.ok ? response.blob() : null))
    .catch(() => null)

  frames.set(url, pending)
  return pending
}

/**
 * Warm order: a move that plays backwards starts on the last frame, so that is
 * the "head" to warm first.
 */
function playOrder(manifest: FrameSequenceManifest, position: number, reverse: boolean): number {
  return reverse ? manifest.count - 1 - position : position
}

/** Warms the head of a sequence: enough to start the move at once. */
export async function preloadHead(
  manifest: FrameSequenceManifest,
  base: string,
  count = 16,
  reverse = false,
): Promise<void> {
  const head = Math.min(count, manifest.count)
  await Promise.all(
    Array.from({ length: head }, (_, position) =>
      loadFrame(base, manifest, playOrder(manifest, position, reverse)),
    ),
  )
}

/**
 * Warms the whole sequence. The frames are fetched in playback order with a
 * few requests in flight, so the head is always ready first and the tail
 * catches up in the background (the same eager model the brand site uses).
 */
export async function preloadSequence(
  manifest: FrameSequenceManifest,
  base: string,
  concurrency = 4,
  reverse = false,
): Promise<void> {
  let next = 0
  const worker = async () => {
    while (next < manifest.count) {
      const position = next
      next += 1
      await loadFrame(base, manifest, playOrder(manifest, position, reverse))
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(concurrency, manifest.count) }, () => worker()),
  )
}
