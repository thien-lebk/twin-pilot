import type { Scene, Unit } from '../../data/types'
import { cn } from '../../lib/cn'

type UnitNavigatorProps = {
  unit: Unit
  scene: Scene
  yaw: number
  onSelect: (sceneId: string) => void
}

export function UnitNavigator({ unit, scene, yaw, onSelect }: UnitNavigatorProps) {
  const currentRoom = unit.rooms.find((room) => room.id === scene.roomId) ?? null

  return (
    <aside
      aria-label="Unit navigator"
      className="pointer-events-auto absolute left-3 top-20 z-20 w-[132px] sm:bottom-24 sm:left-[430px] sm:top-auto sm:w-[190px] lg:bottom-6 lg:left-[450px]"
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

        <div className="relative mt-2 overflow-hidden rounded-xl bg-bone-50" style={{ aspectRatio: unit.planAspect }}>
          <img src={unit.planImage} alt="" className="absolute inset-0 h-full w-full object-contain" />

          {unit.rooms.map((room) => {
            const active = room.id === currentRoom?.id
            return (
              <button
                key={room.id}
                type="button"
                title={room.label}
                aria-label={`Go to ${room.label}`}
                onClick={() => onSelect(room.sceneIds[0])}
                className="absolute -translate-x-1/2 -translate-y-1/2 p-2"
                style={{ left: `${room.planHotspot.x * 100}%`, top: `${room.planHotspot.y * 100}%` }}
              >
                <span
                  className={cn(
                    'block rounded-full border transition-all duration-300',
                    active
                      ? 'h-3 w-3 border-white bg-brand-500 shadow-[0_0_0_3px_rgba(164,40,42,0.28)]'
                      : 'h-2 w-2 border-white/80 bg-ink-900/70 hover:bg-brand-500',
                  )}
                />
              </button>
            )
          })}

          {currentRoom ? (
            <div
              className="pointer-events-none absolute z-10"
              style={{
                left: `${currentRoom.planHotspot.x * 100}%`,
                top: `${currentRoom.planHotspot.y * 100}%`,
                transform: 'translate(-50%, -50%)',
              }}
            >
              <div className="relative h-14 w-14 sm:h-16 sm:w-16" style={{ transform: `rotate(${yaw}deg)` }}>
                <div className="absolute left-1/2 top-0 h-0 w-0 -translate-x-1/2 border-x-[9px] border-b-[24px] border-x-transparent border-b-brand-500/40 sm:border-x-[10px] sm:border-b-[28px]" />
                <div className="absolute left-1/2 top-[3px] h-7 w-px -translate-x-1/2 bg-brand-500/80" />
              </div>
            </div>
          ) : null}

          <span className="pointer-events-none absolute left-1.5 top-1.5 text-[0.45rem] font-semibold uppercase tracking-[0.14em] text-ink-700/60">
            Plan
          </span>
        </div>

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
