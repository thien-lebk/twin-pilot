import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Notice, inputClass, labelClass } from '../ui'

type Room = {
  id: string
  label: string
  shortLabel: string
  sceneIds: string[]
  planHotspot: { x: number; y: number; label: string }
}

type Option = { value: string; label: string }

type Props = {
  value: Room[]
  onChange: (value: Room[]) => void
  image: string
  sceneOptions: Option[]
  disabled?: boolean
}

function normalize(value: unknown): Room[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is Room => Boolean(item) && typeof item === 'object' && 'planHotspot' in (item as object))
}

const clamp = (value: number) => Math.min(1, Math.max(0, value))

export function RoomHotspotEditor({ value, onChange, image, sceneOptions, disabled }: Props) {
  const rooms = useMemo(() => normalize(value), [value])
  const surfaceRef = useRef<HTMLDivElement | null>(null)
  const [dragging, setDragging] = useState<number | null>(null)
  const [selected, setSelected] = useState<number | null>(null)

  const pointFromEvent = (event: ReactPointerEvent) => {
    const surface = surfaceRef.current
    if (!surface) return null
    const rect = surface.getBoundingClientRect()
    return {
      x: clamp((event.clientX - rect.left) / rect.width),
      y: clamp((event.clientY - rect.top) / rect.height),
    }
  }

  const updateRoom = (index: number, patch: Partial<Room>) => {
    onChange(rooms.map((room, current) => (current === index ? { ...room, ...patch } : room)))
  }

  const moveHotspot = (index: number, x: number, y: number) => {
    const room = rooms[index]
    updateRoom(index, { planHotspot: { ...room.planHotspot, x, y } })
  }

  const addRoom = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled || dragging !== null) return
    const point = pointFromEvent(event)
    if (!point) return
    const index = rooms.length
    const room: Room = {
      id: `room-${Date.now().toString(36)}`,
      label: `Room ${index + 1}`,
      shortLabel: `Room ${index + 1}`,
      sceneIds: [],
      planHotspot: { x: point.x, y: point.y, label: `Room ${index + 1}` },
    }
    onChange([...rooms, room])
    setSelected(index)
  }

  const movePoint = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragging === null) return
    const point = pointFromEvent(event)
    if (point) moveHotspot(dragging, point.x, point.y)
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div>
        {image ? (
          <div
            ref={surfaceRef}
            onPointerDown={addRoom}
            onPointerMove={movePoint}
            onPointerUp={() => setDragging(null)}
            onPointerLeave={() => setDragging(null)}
            className="relative max-h-[520px] cursor-crosshair select-none overflow-hidden rounded-2xl border border-white/12 bg-ink-950"
          >
            <img src={image} alt="Floor plan" className="mx-auto block max-h-[520px] w-auto" draggable={false} />
            {rooms.map((room, index) => {
              const x = Number(room.planHotspot?.x ?? 0)
              const y = Number(room.planHotspot?.y ?? 0)
              return (
                <button
                  key={room.id}
                  type="button"
                  onPointerDown={(event) => {
                    event.stopPropagation()
                    if (disabled) return
                    setSelected(index)
                    setDragging(index)
                  }}
                  style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border px-2 py-1 text-[0.6rem] font-semibold shadow-lg ${
                    selected === index
                      ? 'border-white bg-brand-500 text-white'
                      : 'border-white/60 bg-ink-950/85 text-bone-100'
                  }`}
                >
                  {room.shortLabel || room.label}
                </button>
              )
            })}
          </div>
        ) : (
          <Notice tone="info">Set a floor plan image to place room hotspots.</Notice>
        )}
        <p className="mt-2 text-xs text-bone-400">
          Click the plan to add a room, drag a label to reposition it. Each room lists the 360 scenes that belong to it.
        </p>
      </div>

      <div className="max-h-[560px] space-y-2 overflow-y-auto pr-1 text-xs">
        {rooms.map((room, index) => (
          <div
            key={room.id}
            className={`rounded-xl border p-3 ${selected === index ? 'border-brand-400/60 bg-white/[0.06]' : 'border-white/10 bg-white/[0.02]'}`}
          >
            <div className="flex items-center justify-between gap-2">
              <button type="button" onClick={() => setSelected(index)} className="font-semibold text-white">
                {index + 1}. {room.label || 'Untitled'}
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChange(rooms.filter((_room, current) => current !== index))}
                className="text-red-300 hover:text-red-200 disabled:opacity-40"
              >
                Remove
              </button>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <label className="block">
                <span className={labelClass}>Label</span>
                <input
                  value={room.label}
                  onChange={(event) => updateRoom(index, { label: event.target.value })}
                  className={`mt-1 h-9 ${inputClass}`}
                  disabled={disabled}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Short label</span>
                <input
                  value={room.shortLabel}
                  onChange={(event) => updateRoom(index, { shortLabel: event.target.value })}
                  className={`mt-1 h-9 ${inputClass}`}
                  disabled={disabled}
                />
              </label>
            </div>
            <label className="mt-2 block">
              <span className={labelClass}>Plan hotspot label</span>
              <input
                value={room.planHotspot?.label ?? ''}
                onChange={(event) =>
                  updateRoom(index, { planHotspot: { ...room.planHotspot, label: event.target.value } })
                }
                className={`mt-1 h-9 ${inputClass}`}
                disabled={disabled}
              />
            </label>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <label className="block">
                <span className={labelClass}>X</span>
                <input
                  type="number"
                  step="0.001"
                  value={room.planHotspot?.x ?? 0}
                  onChange={(event) =>
                    moveHotspot(index, Number(event.target.value), Number(room.planHotspot?.y ?? 0))
                  }
                  className={`mt-1 h-9 ${inputClass}`}
                  disabled={disabled}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Y</span>
                <input
                  type="number"
                  step="0.001"
                  value={room.planHotspot?.y ?? 0}
                  onChange={(event) =>
                    moveHotspot(index, Number(room.planHotspot?.x ?? 0), Number(event.target.value))
                  }
                  className={`mt-1 h-9 ${inputClass}`}
                  disabled={disabled}
                />
              </label>
            </div>
            <div className="mt-2">
              <span className={labelClass}>360 scenes</span>
              <div className="mt-1 max-h-32 space-y-1 overflow-y-auto rounded-lg border border-white/10 bg-ink-950/60 p-2">
                {sceneOptions.length === 0 ? <p className="text-bone-500">No scenes available.</p> : null}
                {sceneOptions.map((scene) => {
                  const checked = room.sceneIds?.includes(scene.value) ?? false
                  return (
                    <label key={scene.value} className="flex items-center gap-2 text-bone-200">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={disabled}
                        onChange={(event) => {
                          const next = event.target.checked
                            ? [...(room.sceneIds ?? []), scene.value]
                            : (room.sceneIds ?? []).filter((id) => id !== scene.value)
                          updateRoom(index, { sceneIds: next })
                        }}
                        className="h-3.5 w-3.5 accent-brand-500"
                      />
                      <span className="truncate">{scene.label}</span>
                    </label>
                  )
                })}
              </div>
            </div>
          </div>
        ))}
        {rooms.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/15 px-3 py-6 text-center text-bone-400">
            No rooms yet. Click the plan to place one.
          </p>
        ) : null}
      </div>
    </div>
  )
}
