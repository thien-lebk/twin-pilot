import { Modal } from '../../components/ui/Modal'
import type { Unit } from '../../data/types'
import { PlanFrame } from './PlanFrame'

type FloorPlanModalProps = {
  open: boolean
  unit: Unit
  onClose: () => void
  onSelectRoom: (sceneId: string) => void
}

export function FloorPlanModal({ open, unit, onClose, onSelectRoom }: FloorPlanModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="2BR Type 1A floor plan"
      eyebrow={`${unit.code} · Floor ${unit.floor}`}
      wide
    >
      <div className="grid gap-6 p-5 lg:grid-cols-[1fr_240px] lg:p-7">
        <div className="flex items-center justify-center rounded-2xl bg-bone-50 p-3">
          <PlanFrame
            src={unit.planImage}
            alt={`${unit.type} floor plan`}
            aspect={unit.planAspect}
            className="w-full max-w-[560px]"
          >
            {unit.rooms.map((room) => (
              <button
                key={room.id}
                type="button"
                onClick={() => {
                  onSelectRoom(room.sceneIds[0])
                  onClose()
                }}
                className="group absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${room.planHotspot.x * 100}%`, top: `${room.planHotspot.y * 100}%` }}
                aria-label={`Open ${room.label}`}
              >
                <span className="relative grid h-8 w-8 place-items-center rounded-full border-2 border-white bg-brand-500 text-[0.6rem] font-bold text-white shadow-lg transition-transform duration-200 group-hover:scale-110">
                  <span className="h-1.5 w-1.5 rounded-full bg-white" />
                  <span className="pointer-events-none absolute -bottom-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink-950 px-2 py-0.5 text-[0.55rem] font-semibold uppercase tracking-[0.08em] text-white opacity-0 transition-opacity group-hover:opacity-100">
                    {room.shortLabel}
                  </span>
                </span>
              </button>
            ))}
          </PlanFrame>
        </div>

        <div>
          <p className="eyebrow">Apartment navigator</p>
          <p className="mt-2 text-sm leading-6 text-bone-300">
            Select a room on the plan or from the list to jump straight to its 360° view.
          </p>
          <div className="mt-5 space-y-1.5">
            {unit.rooms.map((room) => (
              <button
                key={room.id}
                type="button"
                onClick={() => {
                  onSelectRoom(room.sceneIds[0])
                  onClose()
                }}
                className="flex w-full items-center justify-between rounded-xl border border-white/10 px-3 py-2.5 text-left text-sm text-bone-100 transition-colors hover:border-white/25 hover:bg-white/6 hover:text-white"
              >
                {room.label}
                <span className="text-[0.6rem] uppercase tracking-[0.12em] text-bone-500">
                  {room.sceneIds.length} views
                </span>
              </button>
            ))}
          </div>
          <p className="mt-5 text-[0.62rem] leading-5 text-bone-500">
            Hotspot positions are configured in the CMS unit type. Balcony, laundry and maid’s room are
            shown on the plan but no render was supplied.
          </p>
        </div>
      </div>
    </Modal>
  )
}
