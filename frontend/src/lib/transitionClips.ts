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

// A clip base is a path the player turns into `<base>-1080.mp4`; an uploaded
// single file is used as-is. An image can never be a clip base.
const IMAGE_FILE = /\.(?:avif|gif|jpe?g|png|svg|webp)(?:$|[?#])/i
const VIDEO_FILE = /\.(?:mp4|webm|mov)(?:$|[?#])/i

/** False when `videoBase` holds an image — the clip would request `<image>-1080.mp4`. */
export function isVideoBase(base: string): boolean {
  return base.trim().length > 0 && !IMAGE_FILE.test(base)
}

/** The `<video src>` for a clip base: an encoded variant pair, or one uploaded file. */
export function videoSource(base: string): string {
  if (VIDEO_FILE.test(base)) return base
  const suffix = typeof window !== 'undefined' && window.innerWidth < 900 ? '720' : '1080'
  return `${base}-${suffix}.mp4`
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

export type JourneyClip = {
  clip: TransitionClip
  /** True when the clip was authored for the other direction and plays backwards. */
  reverse: boolean
}

/**
 * The clip that animates a journey. A clip authored for the return direction is
 * replayed backwards, so the CMS only ever needs one film per move: the clip
 * that enters a tower from the plan also leaves it.
 */
export function resolveJourneyClip(
  clips: readonly TransitionClip[],
  from: TransitionView,
  to: TransitionView,
  scope: TransitionScope = {},
): JourneyClip | null {
  const forward = findTransitionClip(clips, from, to, scope)
  if (forward) return { clip: forward, reverse: false }
  const backward = findReverseTransitionClip(clips, to, from, scope)
  return backward ? { clip: backward, reverse: true } : null
}

/**
 * Run backwards, a clip only tells the same story between the same two screens.
 * A clip that covers "every amenity" therefore cannot stand in for one specific
 * 360°: reversing it would fly into the wrong view.
 */
function findReverseTransitionClip(
  clips: readonly TransitionClip[],
  from: TransitionView,
  to: TransitionView,
  scope: TransitionScope,
): TransitionClip | null {
  const amenity = scope.amenityId ?? null
  return findTransitionClip(
    clips.filter((clip) => (clip.amenityId ?? null) === amenity),
    from,
    to,
    scope,
  )
}

/**
 * What the overlay says. A clip played backwards was authored for the other
 * direction, so its wording would describe the wrong journey — the screen knows
 * better and passes its own.
 */
export function journeyText(
  journey: JourneyClip | null,
  fallback: { label: string; caption: string },
): { label: string; caption: string } {
  const authored = journey !== null && !journey.reverse
  return {
    label: (authored && journey.clip.label) || fallback.label,
    caption: (authored && journey.clip.caption) || fallback.caption,
  }
}

/** The still that covers the screen before the first frame of the move. */
export function journeyPoster(journey: JourneyClip): string {
  if (!journey.reverse) return journey.clip.poster
  // A backwards move starts on the clip's last frame.
  const frames = journey.clip.frames?.frames
  if (frames?.length) return frames[frames.length - 1]
  // Bundled clips keep a reverse still beside the forward one (build-media.mjs).
  const name = journey.clip.videoBase.match(/\/media\/transitions\/([a-z0-9-]+)$/i)?.[1]
  return name ? `/media/posters/${name}-reverse.webp` : journey.clip.poster
}
