import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { shouldSkipTransitionVideo } from '../../lib/environment'
import { preloadImage, preloadVideo } from '../../lib/preload'
import { isVideoBase, videoSource } from '../../lib/transitionClips'
import {
  frameSequenceFor,
  loadManifest,
  preloadHead,
  preloadSequence,
  type FrameSequenceManifest,
  type FrameSequenceSource,
} from '../../lib/frameSequence'
import { debugTransition as debug } from '../../lib/transitionDebug'
import { sequenceDurationMs, TRANSITION_SPEED } from '../../lib/transitionSpeed'
import { ArrowRight } from '../ui/Icons'
import { FrameSequencePlayer } from './FrameSequencePlayer'

type ActiveFrames = {
  base: string
  reverse: boolean
  manifest: FrameSequenceManifest
}

type ActiveTransition = TransitionRequest & {
  /** Set when the clip ships as a pre-rendered frame sequence. */
  frames: ActiveFrames | null
}

export type TransitionRequest = {
  base: string
  poster: string
  /** Frames carried by the clip itself (a clip split in the CMS). */
  sequence?: FrameSequenceManifest | null
  /** Play the clip backwards: the return leg of a one-directional move. */
  reverse?: boolean
  destination: string
  label: string
  caption?: string
  /** Project name shown while the clip plays. */
  brand?: string
}

type TransitionProviderProps = {
  children: ReactNode
  /** Opt-in: show a Skip button on transition videos. */
  showSkip?: boolean
  /** Opt-in: show the video progress bar. */
  showProgress?: boolean
}

type TransitionContextValue = {
  play: (request: TransitionRequest) => void
  preload: (request: TransitionRequest, options?: { full?: boolean }) => void
}

const TransitionContext = createContext<TransitionContextValue | null>(null)

/** The clip's own manifest when it has one, else the folder's `manifest.json`. */
function resolveManifest(source: FrameSequenceSource): Promise<FrameSequenceManifest | null> {
  return source.manifest ? Promise.resolve(source.manifest) : loadManifest(source.base)
}

function videoState(video: HTMLVideoElement | null | undefined) {
  if (!video) return {}
  const buffered = video.buffered.length > 0 ? `${video.buffered.start(0).toFixed(1)}-${video.buffered.end(0).toFixed(1)}` : 'none'
  return {
    t: Number(video.currentTime.toFixed(2)),
    readyState: video.readyState,
    networkState: video.networkState,
    paused: video.paused,
    buffered,
    duration: Number.isFinite(video.duration) ? Number(video.duration.toFixed(2)) : null,
  }
}

export function TransitionProvider({
  children,
  showSkip = false,
  showProgress = false,
}: TransitionProviderProps) {
  const navigate = useNavigate()
  const [request, setRequest] = useState<ActiveTransition | null>(null)
  const [closing, setClosing] = useState(false)
  const [progress, setProgress] = useState(0)
  const [videoReady, setVideoReady] = useState(false)
  const closeTimer = useRef<number | null>(null)
  const safetyTimer = useRef<number | null>(null)
  const stallTimer = useRef<number | null>(null)
  const stallAt = useRef(0)
  const startTimer = useRef<number | null>(null)
  const startedRef = useRef(false)
  const startedAt = useRef(0)
  // Bumped on every play() so a slow poster cannot reveal a superseded clip.
  const revealToken = useRef(0)
  const lastVideo = useRef<HTMLVideoElement | null>(null)
  const activeRef = useRef(false)
  const elapsed = () => Math.round(performance.now() - startedAt.current)

  const clear = (timer: { current: number | null }) => {
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = null
  }

  const finish = useCallback((reason: string) => {
    if (!activeRef.current) {
      debug('finish-ignored', { reason, at: elapsed() })
      return
    }
    activeRef.current = false
    delete document.documentElement.dataset.transitionPending
    delete document.documentElement.dataset.transitionActive
    debug('finish', { reason, at: elapsed(), ...videoState(lastVideo.current) })
    clear(startTimer)
    clear(stallTimer)
    clear(safetyTimer)
    setClosing(true)
    if (closeTimer.current) window.clearTimeout(closeTimer.current)
    closeTimer.current = window.setTimeout(() => {
      setRequest(null)
      setClosing(false)
      setProgress(0)
      setVideoReady(false)
    }, 430)
  }, [])

  // A clip that stalls (background tab, blocked autoplay, 404) must never leave
  // the overlay covering the page, so every transition is capped by a timer.
  const armSafety = useCallback(
    (ms: number) => {
      debug('safety-armed', { ms, at: elapsed(), ...videoState(lastVideo.current) })
      if (safetyTimer.current) window.clearTimeout(safetyTimer.current)
      safetyTimer.current = window.setTimeout(() => finish('safety-timeout'), ms)
    },
    [finish],
  )

  /**
   * Buffering only ends a transition if the picture has actually stopped: a
   * `stalled` event alone must never shorten the clip, or the same click plays
   * for one second on a slow link and five on a fast one.
   */
  const watchStall = useCallback(
    (video: HTMLVideoElement) => {
      clear(stallTimer)
      stallAt.current = video.currentTime
      debug('stall-watchdog-armed', { at: elapsed(), ...videoState(video) })
      stallTimer.current = window.setTimeout(() => {
        const moved = Math.abs(video.currentTime - stallAt.current) >= 0.08
        if (!moved) finish('stalled-freeze')
        else debug('stall-recovered', { at: elapsed(), ...videoState(video) })
      }, 3000)
    },
    [finish],
  )

  // The departing screen acknowledges the tap immediately, so a 300 ms wait for
  // the first frame never looks like a dead click.
  const markPending = (pending: boolean) => {
    if (typeof document === 'undefined') return
    if (pending) document.documentElement.dataset.transitionPending = ''
    else delete document.documentElement.dataset.transitionPending
  }

  const play = useCallback(
    (next: TransitionRequest) => {
      startedAt.current = performance.now()
      const skip = shouldSkipTransitionVideo()
      const connection = (navigator as Navigator & { connection?: { effectiveType?: string; downlink?: number } }).connection
      debug('start', {
        base: next.base,
        // A clip stored as frames has no video path; nothing to request.
        src: isVideoBase(next.base) ? videoSource(next.base) : null,
        frames: next.sequence?.count ?? null,
        reverse: next.reverse ?? false,
        destination: next.destination,
        skipped: skip,
        dev: import.meta.env.DEV,
        viewport: `${window.innerWidth}x${window.innerHeight}`,
        visibility: document.visibilityState,
        reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        connection: connection?.effectiveType ?? 'unknown',
        downlink: connection?.downlink ?? null,
      })
      // A backwards move with no frames has nothing to play: a video playing
      // forwards is the wrong journey, so this one simply navigates.
      const sequence = frameSequenceFor(next.base, next.sequence, next.reverse)
      if (next.reverse && !sequence) {
        debug('no-reverse-frames', { base: next.base, destination: next.destination })
        navigate(next.destination)
        return
      }
      // A clip with neither frames nor a video path can never play: a video whose
      // base points at an image is rejected by the demuxer after flashing the
      // poster. Frames alone are enough — that is what a CMS clip splits into.
      if (skip || (!sequence && !isVideoBase(next.base))) {
        if (!sequence && !isVideoBase(next.base)) {
          debug('unusable-base', { base: next.base, destination: next.destination })
        }
        navigate(next.destination)
        return
      }
      markPending(true)
      // The poster paints the cover; the clip is either a pre-decoded frame
      // sequence (starts instantly, never stalls) or the video fallback.
      const source = sequence
      const warm = source ? null : preloadVideo(videoSource(next.base))
      preloadImage(next.poster)

      const manifestPromise = source
        ? Promise.race<FrameSequenceManifest | null>([
            resolveManifest(source),
            new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 800)),
          ])
        : Promise.resolve(null)

      const token = ++revealToken.current
      let revealed = false
      let pictureLanded = false
      let manifestSettled = !source
      let frames: ActiveFrames | null = null

      const reveal = () => {
        if (revealed || !manifestSettled) return
        revealed = true
        // A newer click superseded this one while the poster was decoding.
        if (token !== revealToken.current) return
        markPending(false)
        document.documentElement.dataset.transitionActive = ''
        activeRef.current = true
        setClosing(false)
        setProgress(0)
        setVideoReady(false)
        startedRef.current = false
        clear(stallTimer)
        if (frames) lastVideo.current = null
        setRequest({ ...next, frames })
        armSafety(frames ? Math.min(sequenceDurationMs(frames.manifest) + 800, 10000) : 10000)
        // A poster that never turns into a moving picture is worse than none.
        clear(startTimer)
        startTimer.current = window.setTimeout(() => {
          if (!startedRef.current) finish('never-started')
        }, 4500)
        navigate(next.destination)
        debug('cover-shown', {
          at: elapsed(),
          mode: frames ? 'frames' : 'video',
          reverse: frames?.reverse ?? next.reverse ?? false,
        })
      }

      // The current page stays on screen until there is a picture, so the cut is
      // poster → clip instead of page → black → clip.
      const onPicture = () => {
        if (pictureLanded) return
        pictureLanded = true
        reveal()
      }

      const poster = new Image()
      poster.src = next.poster
      if (typeof poster.decode === 'function') {
        poster.decode().then(onPicture, onPicture)
      } else {
        poster.onload = onPicture
        poster.onerror = onPicture
      }

      // A warm clip is just as good as a poster: often it arrives first.
      if (warm) {
        if (warm.readyState >= 2) onPicture()
        else {
          warm.addEventListener('loadeddata', onPicture, { once: true })
          warm.addEventListener('canplay', onPicture, { once: true })
        }
      }

      manifestPromise.then((manifest) => {
        frames = manifest && source ? { base: source.base, reverse: source.reverse, manifest } : null
        manifestSettled = true
        if (pictureLanded) {
          reveal()
          return
        }
        if (frames) return
        // No sequence on disk for this clip: warm the video instead.
        const video = preloadVideo(videoSource(next.base))
        if (!video) return
        if (video.readyState >= 2) onPicture()
        else {
          video.addEventListener('loadeddata', onPicture, { once: true })
          video.addEventListener('canplay', onPicture, { once: true })
        }
      })

      // A link too slow for a cover does not get one: after this the visitor
      // simply arrives, instead of staring at a black screen or a dead click.
      window.setTimeout(() => {
        if (revealed) return
        revealed = true
        if (token !== revealToken.current) return
        debug('skip-no-picture', { at: elapsed(), base: next.base })
        markPending(false)
        navigate(next.destination)
      }, 2500)
    },
    [armSafety, finish, navigate],
  )

  const preload = useCallback((next: TransitionRequest, options: { full?: boolean } = {}) => {
    if (shouldSkipTransitionVideo()) return
    const source = frameSequenceFor(next.base, next.sequence, next.reverse)
    if (!source) {
      if (!isVideoBase(next.base)) return
      preloadImage(next.poster)
      preloadVideo(videoSource(next.base))
      return
    }
    preloadImage(next.poster)
    resolveManifest(source).then((manifest) => {
      if (!manifest) {
        preloadVideo(videoSource(next.base))
        return
      }
      // Hover only needs the head; a committed journey warms the whole move.
      if (options.full) void preloadSequence(manifest, source.base, 4, source.reverse)
      else void preloadHead(manifest, source.base, 16, source.reverse)
    })
  }, [])

  useEffect(() => {
    return () => {
      if (closeTimer.current) window.clearTimeout(closeTimer.current)
      if (safetyTimer.current) window.clearTimeout(safetyTimer.current)
      delete document.documentElement.dataset.transitionPending
      delete document.documentElement.dataset.transitionActive
    }
  }, [])

  useEffect(() => {
    if (!request) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [request])

  const value = useMemo(() => ({ play, preload }), [play, preload])
  const src = request && !request.frames ? videoSource(request.base) : ''

  return (
    <TransitionContext.Provider value={value}>
      {children}
      {request ? (
        /* Opaque from the first frame: the destination page is already mounted
           underneath, so a transparent cover shows it while the poster decodes. */
        <div
          className={`fixed inset-0 z-[90] bg-ink-950 transition-opacity duration-200 ${
            closing ? 'pointer-events-none opacity-0' : 'opacity-100'
          }`}
          role="status"
          aria-live="polite"
          aria-label={request.label}
        >
          <img
            src={request.poster}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />
          {request.frames ? (
            <FrameSequencePlayer
              key={`${request.frames.base}-${request.destination}`}
              base={request.frames.base}
              manifest={request.frames.manifest}
              reverse={request.frames.reverse}
              onFirstFrame={() => {
                startedRef.current = true
                clear(startTimer)
                setVideoReady(true)
                // The cover is shown before the first frame decodes, so the
                // clip's own duration starts the safety window here.
                armSafety(Math.min(sequenceDurationMs(request.frames!.manifest) + 800, 10000))
                debug('first-frame', { at: elapsed() })
              }}
              onEnded={() => finish('ended')}
            />
          ) : (
            <video
              key={src}
              src={src}
              poster={request.poster}
              autoPlay
              muted
              playsInline
              preload="auto"
              className={`media-cover absolute inset-0 transition-opacity duration-300 ${
                videoReady ? 'opacity-100' : 'opacity-0'
              }`}
              ref={(element) => {
                if (!element) return
                if (element !== lastVideo.current) {
                  debug('element-mounted', { at: elapsed(), ...videoState(element) })
                }
                element.playbackRate = TRANSITION_SPEED
                lastVideo.current = element
              }}
              onCanPlay={(event) => {
                setVideoReady(true)
                debug('canplay', { at: elapsed(), ...videoState(event.currentTarget) })
              }}
              onLoadedData={(event) => {
                setVideoReady(true)
                debug('loadeddata', { at: elapsed(), ...videoState(event.currentTarget) })
              }}
              onPlaying={(event) => {
                setVideoReady(true)
                startedRef.current = true
                clear(startTimer)
                clear(stallTimer)
                debug('playing', { at: elapsed(), ...videoState(event.currentTarget) })
              }}
              onLoadedMetadata={(event) => {
                const { duration } = event.currentTarget
                // Some browsers drop a rate set before the clip is known.
                event.currentTarget.playbackRate = TRANSITION_SPEED
                debug('loadedmetadata', { at: elapsed(), ...videoState(event.currentTarget) })
                if (Number.isFinite(duration) && duration > 0) {
                  armSafety(Math.min((duration * 1000) / TRANSITION_SPEED + 800, 10000))
                }
              }}
              onWaiting={(event) => {
                debug('waiting', { at: elapsed(), ...videoState(event.currentTarget) })
                watchStall(event.currentTarget)
              }}
              onStalled={(event) => {
                debug('stalled', { at: elapsed(), ...videoState(event.currentTarget) })
                watchStall(event.currentTarget)
              }}
              onPause={(event) => debug('pause', { at: elapsed(), ...videoState(event.currentTarget) })}
              onEnded={(event) => {
                debug('ended', { at: elapsed(), ...videoState(event.currentTarget) })
                finish('ended')
              }}
              onError={(event) => {
                const video = event.currentTarget
                debug('error', {
                  at: elapsed(),
                  code: video.error?.code ?? null,
                  message: video.error?.message ?? '',
                  ...videoState(video),
                })
                finish('video-error')
              }}
              onTimeUpdate={(event) => {
                const video = event.currentTarget
                // Only a real advance cancels the stall watchdog; a frozen clip
                // keeps ticking timeupdate with the same currentTime.
                if (stallTimer.current && Math.abs(video.currentTime - stallAt.current) > 0.08) clear(stallTimer)
                if (showProgress && video.duration > 0) setProgress(Math.min(1, video.currentTime / video.duration))
              }}
            />
          )}
          <div className="absolute inset-0" />

          <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-4 p-6 sm:p-10">
            <div className="rise-enter">
              <p className="eyebrow mb-2 text-bone-200">{request.brand ?? 'The Artery'}</p>
              <p className="text-xl font-medium tracking-tight text-white sm:text-2xl">{request.label}</p>
              {request.caption ? (
                <p className="mt-1 max-w-sm text-xs leading-5 text-bone-200">{request.caption}</p>
              ) : null}
            </div>
            {showSkip ? (
              <button
                type="button"
                onClick={() => finish('skip')}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-white/25 bg-ink-950/40 px-4 text-[0.68rem] font-semibold tracking-[0.12em] text-white backdrop-blur-md transition-colors hover:border-white/50 hover:bg-ink-950/65"
              >
                Skip
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>

          {showProgress ? (
            <div className="absolute inset-x-0 bottom-0 p-6 sm:p-10">
              <div className="h-px w-full bg-white/15">
                <div
                  className="h-px bg-brand-400 transition-[width] duration-150"
                  style={{ width: `${Math.max(2, progress * 100)}%` }}
                />
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </TransitionContext.Provider>
  )
}

export function useTransition(): TransitionContextValue {
  const context = useContext(TransitionContext)
  if (!context) throw new Error('useTransition must be used inside TransitionProvider')
  return context
}
