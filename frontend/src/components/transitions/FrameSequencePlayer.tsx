import { useEffect, useRef, useState } from 'react'
import { cn } from '../../lib/cn'
import { loadFrame, type FrameSequenceManifest } from '../../lib/frameSequence'
import { TRANSITION_SPEED } from '../../lib/transitionSpeed'

type FrameSequencePlayerProps = {
  base: string
  manifest: FrameSequenceManifest
  reverse?: boolean
  speed?: number
  onFirstFrame?: () => void
  onEnded: () => void
}

const LOOKAHEAD = 12
/** Live bitmaps are width × height × 4 bytes; this caps what the buffer holds. */
const BUFFER_BYTES = 48 * 1024 * 1024
const MIN_LOOKAHEAD = 4
const MAX_DECODES = 6
/**
 * Frames decoded before the playhead starts. Waiting for more than the first one
 * buys nothing: the poster is already on screen, and every frame the visitor
 * waits for is a moment where the click looks ignored — measured at ~850 ms when
 * this was eight frames plus a "main thread is quiet" gate. A short head plus the
 * hold-don't-skip rule below keeps the opening smooth without the wait.
 */
const START_FRAMES = 2
/**
 * When the main thread is blocked (the destination's WebGL viewer starting up,
 * for instance) the clock runs on. Skipping the frames in between is what reads
 * as a jump, so the move stretches over the gap instead: at most this many
 * frames advance per paint.
 */
const MAX_CATCH_UP = 2

/**
 * Plays a pre-rendered frame sequence on a canvas. Frames arrive as WebP blobs
 * and are decoded a few ahead of the playhead, so the move never waits on a
 * video seek and never drops to a black frame.
 */
export function FrameSequencePlayer({
  base,
  manifest,
  reverse = false,
  speed = TRANSITION_SPEED,
  onFirstFrame,
  onEnded,
}: FrameSequencePlayerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [started, setStarted] = useState(false)
  const onEndedRef = useRef(onEnded)
  const onFirstFrameRef = useRef(onFirstFrame)
  onEndedRef.current = onEnded
  onFirstFrameRef.current = onFirstFrame

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return

    const { count } = manifest
    const fps = manifest.fps * speed
    // Lead time is what matters, but the buffer is capped by pixels: a 1080p
    // frame costs 2.25× a 720p one, and holding 12 of them would cost 100 MB.
    const frameBytes = Math.max(1, manifest.width * manifest.height * 4)
    const budgetFrames = Math.round(BUFFER_BYTES / frameBytes)
    const lookahead = Math.max(
      MIN_LOOKAHEAD,
      Math.round(
        Math.min(LOOKAHEAD, budgetFrames) * Math.max(1, speed),
      ),
    )
    const order = (index: number) => (reverse ? count - 1 - index : index)
    const bitmaps = new Map<number, ImageBitmap>()
    const decoding = new Set<number>()
    let raf = 0
    let disposed = false
    let ended = false
    let lastDrawn: ImageBitmap | null = null
    let startedAt = 0
    let held = 0
    let previous = 0
    let painted = -1

    const sizeCanvas = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const width = Math.round(canvas.clientWidth * dpr)
      const height = Math.round(canvas.clientHeight * dpr)
      if (width > 0 && height > 0 && (canvas.width !== width || canvas.height !== height)) {
        canvas.width = width
        canvas.height = height
      }
    }

    const draw = (bitmap: ImageBitmap) => {
      sizeCanvas()
      const { width, height } = canvas
      if (!width || !height) return false
      const scale = Math.max(width / bitmap.width, height / bitmap.height)
      const drawWidth = bitmap.width * scale
      const drawHeight = bitmap.height * scale
      context.drawImage(bitmap, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight)
      lastDrawn = bitmap
      return true
    }

    const decode = (index: number) => {
      if (index < 0 || index >= count) return
      if (bitmaps.has(index) || decoding.has(index) || decoding.size >= MAX_DECODES) return
      decoding.add(index)
      loadFrame(base, manifest, order(index))
        .then(async (blob) => {
          if (!blob || disposed) return
          const bitmap = await createImageBitmap(blob)
          if (disposed) {
            bitmap.close()
            return
          }
          bitmaps.set(index, bitmap)
        })
        .catch(() => undefined)
        .finally(() => decoding.delete(index))
    }

    const prune = (index: number) => {
      for (const [key, bitmap] of bitmaps) {
        if (Math.abs(key - index) > lookahead + 6) {
          bitmap.close()
          bitmaps.delete(key)
        }
      }
    }

    // Requests the whole buffer window; decode() throttles to MAX_DECODES, so
    // calling this every tick refills the freed slots.
    const fill = (from: number) => {
      for (let ahead = 0; ahead <= lookahead; ahead += 1) decode(from + ahead)
    }

    const end = () => {
      if (ended) return
      ended = true
      cancelAnimationFrame(raf)
      onEndedRef.current()
    }

    const tick = (now: number) => {
      if (disposed) return
      const delta = now - previous
      previous = now
      let index = Math.floor(((now - startedAt - held) / 1000) * fps)
      if (index >= count) {
        end()
        return
      }
      if (painted >= 0 && index - painted > MAX_CATCH_UP) {
        held += ((index - painted - MAX_CATCH_UP) / fps) * 1000
        index = painted + MAX_CATCH_UP
      }
      fill(index)
      const bitmap = bitmaps.get(index)
      if (bitmap) {
        if (draw(bitmap)) painted = index
        prune(index)
      } else {
        // Hold the last painted frame rather than skipping ahead of the eye.
        held += delta
      }
      raf = requestAnimationFrame(tick)
    }

    const waitForFirstFrame = () => {
      if (disposed) return
      // The destination page mounts behind the poster at this exact moment; a
      // short head is enough to ride that out, and it starts the move at once.
      fill(0)
      const first = bitmaps.get(0)
      const head = Math.min(START_FRAMES, count)
      if (!first || bitmaps.size < head) {
        raf = requestAnimationFrame(waitForFirstFrame)
        return
      }
      // The overlay can mount before layout has given the canvas a size; keep
      // waiting so the first painted frame is already at full resolution.
      if (!draw(first)) {
        raf = requestAnimationFrame(waitForFirstFrame)
        return
      }
      setStarted(true)
      onFirstFrameRef.current?.()
      startedAt = performance.now()
      previous = startedAt
      raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(waitForFirstFrame)

    const observer = new ResizeObserver(() => {
      if (lastDrawn) draw(lastDrawn)
    })
    observer.observe(canvas)

    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      observer.disconnect()
      for (const bitmap of bitmaps.values()) bitmap.close()
      bitmaps.clear()
    }
  }, [base, manifest, reverse, speed])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={cn(
        'media-cover absolute inset-0 transition-opacity duration-300',
        started ? 'opacity-100' : 'opacity-0',
      )}
    />
  )
}
