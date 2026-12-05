import type { TransitionClip } from '../data/types'

export type TransitionView = 'masterplan' | 'tower' | 'amenity' | 'unit'

/**
 * The clip that animates `from` → `to`. A clip bound to the amenity wins over a
 * generic one, and a clip belonging to a different amenity is never used — a
 * missing clip simply means the journey navigates without a video.
 */
export function findTransitionClip(
  clips: readonly TransitionClip[],
  from: TransitionView,
  to: TransitionView,
  amenityId?: string | null,
): TransitionClip | null {
  const candidates = clips.filter((clip) => clip.fromView === from && clip.toView === to)
  if (amenityId) {
    const bound = candidates.find((clip) => clip.amenityId === amenityId)
    if (bound) return bound
  }
  return candidates.find((clip) => clip.amenityId === null) ?? null
}
