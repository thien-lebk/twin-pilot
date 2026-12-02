import { useMemo, useRef, useState } from 'react'
import type { Tower, ViewTag } from '../../data/types'
import { cn } from '../../lib/cn'

type FilterId = 'all' | ViewTag

type MasterPlanStageProps = {
  towers: readonly Tower[]
  selectedId: string | null
  activeFilter: FilterId
  onSelect: (tower: Tower) => void
  onPreload: (tower: Tower) => void
}

function centroid(points: Tower['hotspot']): { x: number; y: number } {
  const total = points.reduce((sum, [x, y]) => ({ x: sum.x + x, y: sum.y + y }), { x: 0, y: 0 })
  return { x: (total.x / points.length) * 100, y: (total.y / points.length) * 100 }
}

function isDimmed(tower: Tower, activeFilter: FilterId): boolean {
  return activeFilter !== 'all' && !tower.views.includes(activeFilter)
}

export function MasterPlanStage({ towers, selectedId, activeFilter, onSelect, onPreload }: MasterPlanStageProps) {
  const [loaded, setLoaded] = useState(false)
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const leaveTimer = useRef<number | null>(null)

  const labelTower = useMemo(
    () => towers.find((tower) => tower.id === (hoveredId ?? selectedId)) ?? null,
    [hoveredId, selectedId, towers],
  )

  function handleEnter(tower: Tower) {
    if (leaveTimer.current) window.clearTimeout(leaveTimer.current)
    setHoveredId(tower.id)
    onPreload(tower)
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
          width: 'min(100vw, calc(100dvh * 16 / 9))',
          height: 'min(100dvh, calc(100vw * 9 / 16))',
        }}
      >
        <div
          className={cn(
            'absolute inset-0 bg-ink-900 transition-opacity duration-700',
            loaded ? 'opacity-100' : 'opacity-0',
          )}
        >
          <img
            src="/media/masterplan/master-plan-view-1920.webp"
            srcSet="/media/masterplan/master-plan-view-1920.webp 1920w, /media/masterplan/master-plan-view-3840.webp 3840w"
            sizes="100vw"
            alt="Aerial view of The Artery master plan on Al Reem Island"
            className="media-cover"
            fetchPriority="high"
            onLoad={() => setLoaded(true)}
          />
        </div>

        {!loaded ? <div className="absolute inset-0 animate-pulse bg-ink-800" /> : null}

        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_35%,rgba(8,11,16,0.42)_100%)]" />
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
            const center = centroid(tower.hotspot)
            return (
              <g
                key={tower.id}
                role="button"
                tabIndex={0}
                aria-label={`${tower.name}${tower.placeholder ? ', inventory pending' : ''}`}
                aria-pressed={selected}
                className="hotspot-group outline-none"
                data-active={selected}
                onClick={() => onSelect(tower)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    onSelect(tower)
                  }
                }}
                onPointerEnter={() => handleEnter(tower)}
                onPointerLeave={handleLeave}
                onFocus={() => handleEnter(tower)}
                onBlur={handleLeave}
              >
                <polygon
                  points={points}
                  className="hotspot-polygon"
                  data-active={selected}
                  data-dimmed={dimmed}
                  style={{ cursor: 'pointer' }}
                />
                <circle
                  cx={center.x}
                  cy={center.y}
                  r={3.1}
                  fill="transparent"
                  stroke={selected ? 'rgba(210,28,39,0.8)' : 'transparent'}
                  strokeWidth={0.45}
                  style={{ pointerEvents: 'none' }}
                />
              </g>
            )
          })}
        </svg>

        {labelTower ? (
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+18px)]"
            style={{ left: `${centroid(labelTower.hotspot).x}%`, top: `${centroid(labelTower.hotspot).y}%` }}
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
