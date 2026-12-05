import { findSceneRoom } from '../../data/unit'
import { PlanFrame } from './PlanFrame'
import type { Scene, Unit } from '../../data/types'
import { cn } from '../../lib/cn'

type UnitNavigatorProps = {
  unit: Unit
  scene: Scene
  yaw: number
  onSelect: (sceneId: string) => void
}

const VIEW_CONE_ANGLE = 72
const VIEW_CONE_RADIUS = 46

function viewConePath(radius: number, angleDegrees: number) {
  const halfAngle = (angleDegrees / 2) * (Math.PI / 180)
  const left = { x: 50 - radius * Math.sin(halfAngle), y: 50 - radius * Math.cos(halfAngle) }
  const right = { x: 50 + radius * Math.sin(halfAngle), y: 50 - radius * Math.cos(halfAngle) }
  return `M 50 50 L ${left.x} ${left.y} A ${radius} ${radius} 0 0 1 ${right.x} ${right.y} Z`
}

const VIEW_CONE_PATH = viewConePath(VIEW_CONE_RADIUS, VIEW_CONE_ANGLE)

export function UnitNavigator({ unit, scene, yaw, onSelect }: UnitNavigatorProps) {
  const currentRoom = findSceneRoom(unit, scene)

  return (
    <aside
      aria-label="Unit navigator"
      className="pointer-events-auto absolute left-3  top-20 z-20 w-[132px] sm:bottom-24 sm:left-[430px] sm:top-auto sm:w-[190px] lg:bottom-24 lg:left-auto lg:right-6"
    >
      <div className="rounded-2xl border border-white/12 bg-ink-950/72 p-2.5 shadow-[0_20px_60px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:p-3.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[0.48rem] font-semibold uppercase tracking-[0.18em] text-bone-200 sm:text-[0.55rem]">
            Unit navigator
          </p>
          <span className="text-[0.46rem] uppercase tracking-[0.12em] text-bone-500 sm:text-[0.52rem]">
            {unit.floor}
          </span>
        </div>
        <p className="mt-0.5 text-[0.5rem] text-bone-500 sm:text-[0.56rem]">Tap a room to move</p>

        <PlanFrame
          src={unit.planImage}
          alt={`${unit.type} floor plan`}
          aspect={unit.planAspect}
          className="mt-2 overflow-hidden rounded-xl bg-bone-50"
        >
          {unit.rooms.map((room) => {
            const active = room.id === currentRoom?.id
            const empty = room.sceneIds.length === 0
            return (
              <button
                key={room.id}
                type="button"
                title={empty ? `${room.label} — no 360° scene yet` : room.label}
                aria-label={`Go to ${room.label}`}
                onClick={() => onSelect(room.sceneIds[0])}
                disabled={empty}
                className={cn(
                  'absolute z-10 -translate-x-1/2 -translate-y-1/2 p-2',
                  empty && 'cursor-not-allowed opacity-40',
                )}
                style={{ left: `${room.planHotspot.x * 100}%`, top: `${room.planHotspot.y * 100}%` }}
              >
                <span
                  className={cn(
                    'block rounded-full transition-all duration-300',
                    active
                      ? 'h-3.5 w-3.5 border-2 border-white bg-[#d9c09a] shadow-[0_0_0_3px_rgba(217,192,154,0.28)]'
                      : 'h-2 w-2 border border-white/80 bg-ink-900/70 hover:bg-[#d9c09a]',
                  )}
                />
              </button>
            )
          })}

          {currentRoom ? (
            <svg
              viewBox="0 0 100 100"
              aria-hidden="true"
              className="pointer-events-none absolute z-0 h-14 w-14 -translate-x-1/2 -translate-y-1/2 overflow-visible"
              style={{
                left: `${currentRoom.planHotspot.x * 100}%`,
                top: `${currentRoom.planHotspot.y * 100}%`,
              }}
            >
              <g transform={`rotate(${yaw} 50 50)`}>
                <path
                  d={VIEW_CONE_PATH}
                  fill="rgba(190, 168, 132, 0.75)"
                  stroke="rgba(224, 203, 164, 0.95)"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
              </g>
            </svg>
          ) : null}

          <span className="pointer-events-none absolute left-1.5 top-1.5 text-[0.45rem] font-semibold uppercase tracking-[0.14em] text-ink-700/60">
            Plan
          </span>
        </PlanFrame>

        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="truncate text-[0.52rem] font-medium text-bone-100 sm:text-[0.6rem]">
            {currentRoom?.label ?? scene.title}
          </span>
          <span className="shrink-0 text-[0.46rem] tabular-nums text-bone-500 sm:text-[0.52rem]">
            {Math.round(yaw)}°
          </span>
        </div>
        <p className="mt-1 text-[0.44rem] leading-3 text-bone-500 sm:text-[0.5rem]">Drag to look · scroll to zoom</p>
      </div>
    </aside>
  )
}
