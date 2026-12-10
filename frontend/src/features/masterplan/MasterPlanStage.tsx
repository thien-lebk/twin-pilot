import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import type { Masterplan, Tower, ViewTag } from '../../data/types'
import { shouldSkipTransitionVideo } from '../../lib/environment'
import { cn } from '../../lib/cn'
import { Waves } from '../../components/ui/Icons'
import { ZoomControl } from './ZoomControl'

type FilterId = 'all' | ViewTag

/** A 360° the plan can enter directly, with its labelled point. */
export type PlanMarker = {
  id: string
  name: string
  x: number
  y: number
  label?: string
}

type MasterPlanStageProps = {
  masterplan: Masterplan
  projectName: string
  towers: readonly Tower[]
  /** Amenity points drawn on the plan; clicking one enters that 360°. */
  markers?: readonly PlanMarker[]
  onMarker?: (id: string) => void
  /** False while the Amenities panel is collapsed: its points belong to it. */
  showMarkers?: boolean
  selectedId: string | null
  activeFilter?: FilterId
  onSelect: (tower: Tower) => void
  onPreload: (tower: Tower) => void
  /** Where the selected tower sits on screen, so the panel can sit beside it. */
  onAnchor?: (anchor: TowerAnchor | null) => void
}

function towerCenter(tower: Tower): { x: number; y: number } {
  if (tower.overlay) {
    return {
      x: (tower.overlay.x + tower.overlay.width / 2) * 100,
      y: (tower.overlay.y + tower.overlay.height / 2) * 100,
    }
  }
  const total = tower.hotspot.reduce((sum, [x, y]) => ({ x: sum.x + x, y: sum.y + y }), { x: 0, y: 0 })
  return { x: (total.x / tower.hotspot.length) * 100, y: (total.y / tower.hotspot.length) * 100 }
}

/** The tower's own footprint, in viewport pixels: the card clears this box. */
export type TowerAnchor = {
  /** Horizontal centre. */
  x: number
  /** Vertical centre. */
  y: number
  left: number
  right: number
  top: number
  bottom: number
}

/** The footprint as percentages of the plan (0-100 on both axes). */
function towerBounds(tower: Tower): { left: number; right: number; top: number; bottom: number } {
  if (tower.overlay) {
    const { x, y, width, height } = tower.overlay
    return { left: x * 100, right: (x + width) * 100, top: y * 100, bottom: (y + height) * 100 }
  }
  const xs = tower.hotspot.map(([x]) => x * 100)
  const ys = tower.hotspot.map(([, y]) => y * 100)
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) }
}

function isDimmed(tower: Tower, activeFilter: FilterId): boolean {
  return activeFilter !== 'all' && !tower.views.includes(activeFilter)
}

/**
 * The "tap one of these" marker the brand site uses: a soft ring, two staggered
 * pulses, and a bright core. Drawn in its own viewBox so the circles stay round
 * on a plan that is stretched to the viewport.
 */
function TowerPing({ delay }: { delay: number }) {
  return (
    <svg width="96" height="96" viewBox="0 0 128 128" aria-hidden="true" className="overflow-visible scale-50">
      <circle r="64" cx="64" cy="64" fill="rgba(255,255,255,0.035)" stroke="rgba(255,255,255,0.2)" strokeWidth="2.5" />
      <circle
        r="42"
        cx="64"
        cy="64"
        fill="rgba(255,255,255,0.72)"
        className="animate-ping"
        style={{
          transformBox: 'fill-box',
          transformOrigin: 'center',
          animationDuration: '2.6s',
          animationDelay: `${delay % 2.6}s`,
          animationTimingFunction: 'cubic-bezier(0.4, 0, 0.2, 1)',
        }}
      />
      <circle
        r="42"
        cx="64"
        cy="64"
        fill="rgba(255,255,255,0.38)"
        className="animate-ping"
        style={{
          transformBox: 'fill-box',
          transformOrigin: 'center',
          animationDuration: '2.6s',
          animationDelay: `${(delay + 1.3) % 2.6}s`,
          animationTimingFunction: 'cubic-bezier(0.4, 0, 0.2, 1)',
        }}
      />
      <circle r="28" cx="64" cy="64" fill="rgba(255,255,255,0.62)" />
    </svg>
  )
}

export function MasterPlanStage({
  masterplan,
  projectName,
  towers,
  markers = [],
  onMarker,
  showMarkers = true,
  selectedId,
  activeFilter='all',
  onSelect,
  onPreload,
  onAnchor,
}: MasterPlanStageProps) {
  const [imageLoaded, setImageLoaded] = useState(false)
  const [videoReady, setVideoReady] = useState(false)
  const [videoEnabled] = useState(() => !shouldSkipTransitionVideo())
  const leaveTimer = useRef<number | null>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [isPanning, setIsPanning] = useState(false)
  const panStart = useRef<{ pointerX: number; pointerY: number; x: number; y: number } | null>(null)
  const defaultImage = '/media/masterplan/master-plan-view-1920.webp'
  const imageSrc = masterplan.image || defaultImage
  const imageSrcSet =
    imageSrc === defaultImage
      ? `${defaultImage} 1920w, /media/masterplan/master-plan-view-3840.webp 3840w`
      : undefined
  const posterSrc = masterplan.poster || imageSrc
  const videoSrc =
    masterplan.video ||
    (typeof window !== 'undefined' && window.innerWidth < 900
      ? '/media/masterplan/masterplan-loop-720.mp4'
      : '/media/masterplan/masterplan-loop-1080.mp4')

  const selectedTower = selectedId ? (towers.find((tower) => tower.id === selectedId) ?? null) : null

  /**
   * The tower's centre in viewport pixels. The plan is stretched to its stage and
   * then scaled and panned, so the stage's own rect already contains those: the
   * hotspot percentage can be applied to it directly. Measured per frame for a
   * moment after a change, so the panel follows the zoom animation instead of
   * jumping at the end of it.
   */
  useEffect(() => {
    if (!onAnchor) return
    if (!selectedTower) {
      onAnchor(null)
      return
    }
    const center = towerCenter(selectedTower)
    let frame = 0
    let until = performance.now() + 450
    const measure = () => {
      const stage = stageRef.current
      if (!stage) return
      const rect = stage.getBoundingClientRect()
      const bounds = towerBounds(selectedTower)
      onAnchor({
        x: rect.left + (center.x / 100) * rect.width,
        y: rect.top + (center.y / 100) * rect.height,
        left: rect.left + (bounds.left / 100) * rect.width,
        right: rect.left + (bounds.right / 100) * rect.width,
        top: rect.top + (bounds.top / 100) * rect.height,
        bottom: rect.top + (bounds.bottom / 100) * rect.height,
      })
      if (performance.now() < until) frame = requestAnimationFrame(measure)
    }
    measure()

    const reflow = () => {
      until = performance.now() + 450
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(measure)
    }
    window.addEventListener('resize', reflow)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', reflow)
    }
  }, [onAnchor, selectedTower, zoom, pan])

  function handleEnter(tower: Tower) {
    if (leaveTimer.current) window.clearTimeout(leaveTimer.current)
    onPreload(tower)
  }

  function handlePointerEnter(tower: Tower) {
    if (leaveTimer.current) window.clearTimeout(leaveTimer.current)
    onPreload(tower)
    if (selectedId && tower.id !== selectedId) return
  }

  /** Keeps the zoomed plan covering the viewport instead of drifting into a void. */
  const clampPan = useCallback((next: { x: number; y: number }, scale: number) => {
    const stage = stageRef.current
    if (!stage) return next
    const maxX = Math.max(0, (stage.offsetWidth * scale - window.innerWidth) / 2)
    const maxY = Math.max(0, (stage.offsetHeight * scale - window.innerHeight) / 2)
    return {
      x: Math.min(maxX, Math.max(-maxX, next.x)),
      y: Math.min(maxY, Math.max(-maxY, next.y)),
    }
  }, [])

  const handleZoom = useCallback(
    (next: number) => {
      const clamped = Math.min(3, Math.max(1, next))
      setZoom(clamped)
      setPan((current) => (clamped === 1 ? { x: 0, y: 0 } : clampPan(current, clamped)))
    },
    [clampPan],
  )

  function handlePanStart(event: ReactPointerEvent<HTMLDivElement>) {
    if (zoom <= 1) return
    // A press that starts on a tower keeps its click; only empty map area pans.
    if ((event.target as Element).closest('[role="button"]')) return
    panStart.current = { pointerX: event.clientX, pointerY: event.clientY, x: pan.x, y: pan.y }
    setIsPanning(true)
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function handlePanMove(event: ReactPointerEvent<HTMLDivElement>) {
    const start = panStart.current
    if (!start) return
    setPan(
      clampPan(
        { x: start.x + event.clientX - start.pointerX, y: start.y + event.clientY - start.pointerY },
        zoom,
      ),
    )
  }

  function handlePanEnd(event: ReactPointerEvent<HTMLDivElement>) {
    if (!panStart.current) return
    panStart.current = null
    setIsPanning(false)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  return (
    <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
      <div
        ref={stageRef}
        onPointerDown={handlePanStart}
        onPointerMove={handlePanMove}
        onPointerUp={handlePanEnd}
        onPointerCancel={handlePanEnd}
        className={cn(
          'relative shrink-0 overflow-hidden',
          zoom > 1 && 'cursor-grab touch-none',
          isPanning && 'cursor-grabbing!',
          !isPanning && 'transition-transform duration-300 ease-out',
        )}
        style={{
          width: 'max(100vw, calc(100dvh * 16 / 9))',
          height: 'max(100dvh, calc(100vw * 9 / 16))',
          transform: zoom === 1 ? undefined : `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
        }}
      >
        <div className="absolute inset-0">
          <img
            src={imageSrc}
            srcSet={imageSrcSet}
            sizes="100vw"
            alt={`Aerial view of the ${projectName} master plan`}
            className="media-cover absolute inset-0"
            fetchPriority="high"
            onLoad={() => setImageLoaded(true)}
          />
          {videoEnabled ? (
            <video
              src={videoSrc}
              poster={posterSrc}
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
              aria-hidden="true"
              tabIndex={-1}
              onCanPlay={() => setVideoReady(true)}
              onPlaying={() => setVideoReady(true)}
              onError={() => setVideoReady(false)}
              className={cn(
                'media-cover absolute inset-0 pointer-events-none transition-opacity duration-[1200ms]',
                videoReady ? 'opacity-100' : 'opacity-0',
              )}
            />
          ) : null}
        </div>

        {!imageLoaded ? <div className="absolute inset-0 animate-pulse bg-ink-800" /> : null}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-ink-950/80 to-transparent" />

        <svg
          className="absolute inset-0 h-full w-full"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          role="group"
          aria-label="Select a tower on the master plan"
        >
          {towers.map((tower) => {
            const selected = tower.id === selectedId
            const dimmed = isDimmed(tower, activeFilter)
            const points = tower.hotspot.map(([x, y]) => `${x * 100},${y * 100}`).join(' ')
            return (
              <g
                key={tower.id}
                role="button"
                tabIndex={0}
                aria-label={`${tower.name}${tower.placeholder ? ', inventory pending' : ''}`}
                aria-pressed={selected}
                className="hotspot-group outline-none"
                data-active={selected}
                data-dimmed={dimmed}
                data-hover-disabled={Boolean(selectedId) && !selected}
                onClick={() => onSelect(tower)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    onSelect(tower)
                  }
                }}
                onPointerEnter={() => handlePointerEnter(tower)}
                onFocus={() => handleEnter(tower)}
              >
                {tower.overlay ? (
                  <svg
                    x={tower.overlay.x * 100}
                    y={tower.overlay.y * 100}
                    width={tower.overlay.width * 100}
                    height={tower.overlay.height * 100}
                    viewBox={tower.overlay.viewBox}
                    preserveAspectRatio="none"
                    overflow="visible"
                  >
                    <path d={tower.overlay.path} className="hotspot-shape" style={{ pointerEvents: 'none' }} />
                    <path
                      d={tower.overlay.path}
                      fill="transparent"
                      style={{ cursor: 'pointer', pointerEvents: 'all' }}
                    />
                  </svg>
                ) : (
                  <>
                    <polygon points={points} className="hotspot-shape" style={{ pointerEvents: 'none' }} />
                    <polygon points={points} fill="transparent" style={{ cursor: 'pointer', pointerEvents: 'all' }} />
                  </>
                )}
              </g>
            )
          })}
        </svg>

        <div className="pointer-events-none absolute inset-0 z-[5]">
          {towers.map((tower, index) => {
            const center = towerCenter(tower)
            return (
              <span
                key={tower.id}
                className={cn(
                  'absolute -translate-x-1/2 -translate-y-1/2',
                  'transition-all duration-1000 ease-in-out 75',
                  selectedId === tower.id
                    ? 'opacity-0'
                    : 'opacity-100'
                )}
                style={{ left: `${center.x}%`, top: `${center.y}%` }}
              >
                <TowerPing delay={index * 1.3} />
              </span>
            )
          })}
        </div>

        {/* Amenity points: a pin with its label, so a 360° is reachable from the
            plan itself and not only from the panel. Only the pins take clicks —
            the layer stays click-through, or it sits over the tower hotspots. */}
        {showMarkers && markers.length > 0 ? (
          // Hidden on a phone: the sheet lists the same views, and a pin over the
          // plan only competes with the tower it sits next to.
          <div className="pointer-events-none absolute inset-0 z-[6] hidden lg:block">
            {markers.map((marker) => (
              <button
                key={marker.id}
                type="button"
                onClick={() => onMarker?.(marker.id)}
                aria-label={`View ${marker.name}`}
                data-testid="plan-marker"
                // The tail tip is the coordinate: the badge hangs above it, the
                // way the brand site marks an amenity on its own plan.
                className="group pointer-events-auto absolute flex -translate-x-1/2 -translate-y-full cursor-pointer flex-col items-center"
                style={{ left: `${marker.x}%`, top: `${marker.y}%` }}
              >
                <span className="flex flex-col items-center gap-1 rounded-[11px] bg-white/80 px-3.5 py-1.5 shadow-[0_6px_18px_rgba(15,23,42,0.28)] backdrop-blur-md transition-transform duration-200 group-hover:scale-[1.04] group-focus-visible:ring-2 group-focus-visible:ring-white">
                  <Waves className="size-3.5 text-brand-500" />
                  <span className="whitespace-nowrap text-[10px] font-extrabold uppercase leading-none tracking-[0.16em] text-brand-500">
                    {marker.label || marker.name}
                  </span>
                </span>
                <svg width="10" height="7" viewBox="0 0 10 7" aria-hidden="true" className="-mt-px">
                  <polygon points="0,0 10,0 5,7" fill="rgba(255,255,255,0.8)" />
                </svg>
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="absolute right-2 top-20 z-20 sm:right-4 md:top-24 lg:right-8">
        <ZoomControl value={zoom} onChange={handleZoom} />
      </div>
    </div>
  )
}
