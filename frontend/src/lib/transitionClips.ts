import type { TransitionClip } from '../data/types'

export type TransitionView = 'masterplan' | 'tower' | 'amenity' | 'unit'

/**
 * What the journey is about. A clip that names a tower or an amenity only
 * applies to that tower or amenity; a clip that names neither covers every
 * journey of its kind. Nothing is ever borrowed across towers or amenities.
 */
export type TransitionScope = {
  amenityId?: string | null
  towerId?: string | null
}

function matchScore(clip: TransitionClip, scope: TransitionScope): number {
  let score = 0
  if (clip.amenityId) {
    if (clip.amenityId !== scope.amenityId) return -1
    score += 2
  }
  if (clip.towerId) {
    if (clip.towerId !== scope.towerId) return -1
    score += 1
  }
  return score
}

/**
 * The clip that animates `from` → `to` for this journey. The most specific clip
 * wins: tower + amenity, then amenity (the scene the visitor is about to see),
 * then tower, then the project-wide one. A missing clip means the journey
 * simply navigates without a video.
 */
export function findTransitionClip(
  clips: readonly TransitionClip[],
  from: TransitionView,
  to: TransitionView,
  scope: TransitionScope = {},
): TransitionClip | null {
  let best: TransitionClip | null = null
  let bestScore = -1
  for (const clip of clips) {
    if (clip.fromView !== from || clip.toView !== to) continue
    const score = matchScore(clip, scope)
    if (score > bestScore) {
      best = clip
      bestScore = score
    }
  }
  return best
}
