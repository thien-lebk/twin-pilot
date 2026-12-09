import type { FrameSequenceManifest } from './frameSequence'

/**
 * Playback rate for the pre-rendered moves. The assets already carry the brand
 * site's timing (see `build-media.mjs`: sampled at 15 fps, played at 30 fps for
 * a ~2.5 s move), so the default just plays them as authored. Raise it to cut
 * the move shorter still — the frame buffer grows with the rate, so the player
 * keeps the same lead time and the same even pacing.
 */
const DEFAULT_SPEED = 1
const MIN_SPEED = 0.5
const MAX_SPEED = 4

function readSpeed(raw: string | undefined): number {
  if (raw === undefined || raw.trim() === '') return DEFAULT_SPEED
  const value = Number(raw)
  return Number.isFinite(value) && value >= MIN_SPEED && value <= MAX_SPEED ? value : DEFAULT_SPEED
}

export const TRANSITION_SPEED = readSpeed(import.meta.env.VITE_TRANSITION_SPEED)

/** Wall-clock length of a sequence once playback speed is applied. */
export function sequenceDurationMs(
  manifest: FrameSequenceManifest,
  speed: number = TRANSITION_SPEED,
): number {
  return (manifest.count / (manifest.fps * speed)) * 1000
}
