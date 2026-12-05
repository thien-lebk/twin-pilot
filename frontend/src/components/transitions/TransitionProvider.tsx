import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { shouldSkipTransitionVideo } from '../../lib/environment'
import { preloadImage, preloadVideo } from '../../lib/preload'
import { ArrowRight } from '../ui/Icons'

export type TransitionRequest = {
  base: string
  poster: string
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
  preload: (request: TransitionRequest) => void
}

const TransitionContext = createContext<TransitionContextValue | null>(null)

function videoSource(base: string): string {
  const suffix = typeof window !== 'undefined' && window.innerWidth < 900 ? '720' : '1080'
  return `${base}-${suffix}.mp4`
}

export function TransitionProvider({
  children,
  showSkip = false,
  showProgress = false,
}: TransitionProviderProps) {
  const navigate = useNavigate()
  const [request, setRequest] = useState<TransitionRequest | null>(null)
  const [closing, setClosing] = useState(false)
  const [progress, setProgress] = useState(0)
  const [videoReady, setVideoReady] = useState(false)
  const closeTimer = useRef<number | null>(null)
  const safetyTimer = useRef<number | null>(null)
  const stallTimer = useRef<number | null>(null)
  const stallAt = useRef(0)
  const startTimer = useRef<number | null>(null)
  const startedRef = useRef(false)

  const clear = (timer: { current: number | null }) => {
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = null
  }

  const finish = useCallback(() => {
    clear(startTimer)
    clear(stallTimer)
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
      if (safetyTimer.current) window.clearTimeout(safetyTimer.current)
      safetyTimer.current = window.setTimeout(finish, ms)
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
      stallTimer.current = window.setTimeout(() => {
        if (Math.abs(video.currentTime - stallAt.current) < 0.08) finish()
      }, 3000)
    },
    [finish],
  )

  const play = useCallback(
    (next: TransitionRequest) => {
      if (shouldSkipTransitionVideo()) {
        navigate(next.destination)
        return
      }
      setClosing(false)
      setProgress(0)
      setVideoReady(false)
      startedRef.current = false
      clear(stallTimer)
      preloadImage(next.poster)
      setRequest(next)
      armSafety(10000)
      // A poster that never turns into video is worse than no transition.
      clear(startTimer)
      startTimer.current = window.setTimeout(() => {
        if (!startedRef.current) finish()
      }, 4500)
      navigate(next.destination)
    },
    [armSafety, finish, navigate],
  )

  const preload = useCallback((next: TransitionRequest) => {
    if (shouldSkipTransitionVideo()) return
    preloadVideo(videoSource(next.base))
    preloadImage(next.poster)
  }, [])

  useEffect(() => {
    return () => {
      if (closeTimer.current) window.clearTimeout(closeTimer.current)
      if (safetyTimer.current) window.clearTimeout(safetyTimer.current)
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
  const src = request ? videoSource(request.base) : ''

  return (
    <TransitionContext.Provider value={value}>
      {children}
      {request ? (
        <div
          className={`fixed inset-0 z-[90]  ${closing ? 'pointer-events-none opacity-0' : 'opacity-100'}`}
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
            onCanPlay={() => setVideoReady(true)}
            onLoadedData={() => setVideoReady(true)}
            onPlaying={() => {
              setVideoReady(true)
              startedRef.current = true
              clear(startTimer)
              clear(stallTimer)
            }}
            onLoadedMetadata={(event) => {
              const duration = event.currentTarget.duration
              if (Number.isFinite(duration) && duration > 0) armSafety(Math.min(duration * 1000 + 800, 10000))
            }}
            onWaiting={(event) => watchStall(event.currentTarget)}
            onStalled={(event) => watchStall(event.currentTarget)}
            onEnded={finish}
            onError={finish}
            onTimeUpdate={(event) => {
              const video = event.currentTarget
              // Only a real advance cancels the stall watchdog; a frozen clip
              // keeps ticking timeupdate with the same currentTime.
              if (stallTimer.current && Math.abs(video.currentTime - stallAt.current) > 0.08) clear(stallTimer)
              if (showProgress && video.duration > 0) setProgress(Math.min(1, video.currentTime / video.duration))
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-ink-950/80 via-transparent to-ink-950/35" />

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
                onClick={finish}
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
