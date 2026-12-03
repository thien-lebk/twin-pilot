import { useMemo, useRef, useState } from 'react'
import type { Masterplan, Tower, ViewTag } from '../../data/types'
import { shouldSkipTransitionVideo } from '../../lib/environment'
import { cn } from '../../lib/cn'

type FilterId = 'all' | ViewTag

type MasterPlanStageProps = {
  masterplan: Masterplan
  projectName: string
  towers: readonly Tower[]
  selectedId: string | null
  activeFilter: FilterId
  onSelect: (tower: Tower) => void
  onPreload: (tower: Tower) => void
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

function isDimmed(tower: Tower, activeFilter: FilterId): boolean {
  return activeFilter !== 'all' && !tower.views.includes(activeFilter)
}

export function MasterPlanStage({ masterplan, projectName, towers, selectedId, activeFilter, onSelect, onPreload }: MasterPlanStageProps) {
  const [imageLoaded, setImageLoaded] = useState(false)
  const [videoReady, setVideoReady] = useState(false)
  const [videoEnabled] = useState(() => !shouldSkipTransitionVideo())
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const leaveTimer = useRef<number | null>(null)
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

  const labelTower = useMemo(
    () => towers.find((tower) => tower.id === (selectedId ?? hoveredId)) ?? null,
    [hoveredId, selectedId, towers],
  )

  function handleEnter(tower: Tower) {
    if (leaveTimer.current) window.clearTimeout(leaveTimer.current)
    setHoveredId(tower.id)
    onPreload(tower)
  }

  function handlePointerEnter(tower: Tower) {
    if (leaveTimer.current) window.clearTimeout(leaveTimer.current)
    onPreload(tower)
    if (selectedId && tower.id !== selectedId) return
    setHoveredId(tower.id)
  }

  function handleLeave() {
    leaveTimer.current = window.setTimeout(() => {
      setHoveredId(null)
    }, 60)
  }

  return (
    <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
      <div
        className="relative shrink-0 overflow-hidden"
        style={{
          width: 'max(100vw, calc(100dvh * 16 / 9))',
          height: 'max(100dvh, calc(100vw * 9 / 16))',
        }}
      >
        <div className="absolute inset-0 bg-ink-900">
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
                onPointerLeave={handleLeave}
                onFocus={() => handleEnter(tower)}
                onBlur={handleLeave}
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
            const dimmed = isDimmed(tower, activeFilter)
            return (
              <span
                key={tower.id}
                className={cn(
                  'absolute -translate-x-1/2 -translate-y-1/2 transition-opacity duration-300',
                  dimmed ? 'opacity-20' : 'opacity-100',
                )}
                style={{ left: `${center.x}%`, top: `${center.y}%` }}
              >
                <span className="relative flex h-5 w-5 items-center justify-center">
                  <span
                    className="absolute inline-flex h-5 w-5 animate-ping rounded-full bg-white/45"
                    style={{ animationDelay: `${index * 0.45}s`, animationDuration: '2.6s' }}
                  />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-white/90 shadow-[0_0_12px_rgba(255,255,255,0.9)]" />
                </span>
              </span>
            )
          })}
        </div>

        {labelTower ? (
          <div
            data-testid="tower-label"
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+18px)]"
            style={{ left: `${towerCenter(labelTower).x}%`, top: `${towerCenter(labelTower).y}%` }}
          >
            <div className="flex items-center gap-2 rounded-full border border-white/20 bg-ink-950/80 px-3 py-1.5 shadow-xl backdrop-blur-md">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-400" />
              <span className="whitespace-nowrap text-[0.66rem] font-semibold tracking-[0.08em] text-white">
                {labelTower.name}
              </span>
              {labelTower.placeholder ? (
                <span className="whitespace-nowrap text-[0.55rem] uppercase tracking-[0.16em] text-bone-300">
                  pending
                </span>
              ) : null}
            </div>
          </div>
        ) : null}

        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="mt-24 hidden text-center sm:block">
            {!selectedId ? (
              <div className="rise-enter rounded-full border border-white/12 bg-ink-950/25 px-5 py-2 backdrop-blur-sm">
                <p className="text-[0.62rem] font-semibold tracking-[0.22em] text-bone-200/90">
                  HOVER OR SELECT A TOWER
                </p>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  )
}
