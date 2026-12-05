import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Button } from '../../components/ui/Button'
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

const emptyDraft = { label: '', shortLabel: '', sceneIds: [] as string[] }

function ScenePicker({ selected, options, onChange, disabled }: {
  selected: string[]
  options: Option[]
  onChange: (next: string[]) => void
  disabled?: boolean
}) {
  return (
    <div className="mt-1 max-h-36 space-y-1 overflow-y-auto rounded-lg border border-white/10 bg-ink-950/60 p-2">
      {options.length === 0 ? <p className="text-bone-500">No scenes available.</p> : null}
      {options.map((scene) => {
        const checked = selected.includes(scene.value)
        return (
          <label key={scene.value} className="flex items-center gap-2 text-bone-200">
            <input
              type="checkbox"
              checked={checked}
              disabled={disabled}
              onChange={(event) =>
                onChange(event.target.checked ? [...selected, scene.value] : selected.filter((id) => id !== scene.value))
              }
              className="h-3.5 w-3.5 accent-brand-500"
            />
            <span className="truncate">{scene.label}</span>
          </label>
        )
      })}
    </div>
  )
}

export function RoomHotspotEditor({ value, onChange, image, sceneOptions, disabled }: Props) {
  const rooms = useMemo(() => normalize(value), [value])
  const surfaceRef = useRef<HTMLDivElement | null>(null)
  const listRef = useRef<HTMLDivElement | null>(null)
  const rowRefs = useRef<Array<HTMLDivElement | null>>([])
  const [dragging, setDragging] = useState<number | null>(null)
  const [selected, setSelected] = useState<number | null>(null)
  const [draft, setDraft] = useState(emptyDraft)
  const [placing, setPlacing] = useState(false)

  // Clicking a marker on the plan selects that room; scroll its row into view so
  // the fields being edited are the ones on screen. Only the list scrolls — the
  // page itself stays where it is.
  useEffect(() => {
    if (selected === null) return
    const list = listRef.current
    const row = rowRefs.current[selected]
    if (!list || !row) return
    const listBox = list.getBoundingClientRect()
    const rowBox = row.getBoundingClientRect()
    const margin = 8
    if (rowBox.top < listBox.top) {
      list.scrollTo({ top: list.scrollTop + rowBox.top - listBox.top - margin, behavior: 'smooth' })
    } else if (rowBox.bottom > listBox.bottom) {
      list.scrollTo({ top: list.scrollTop + rowBox.bottom - listBox.bottom + margin, behavior: 'smooth' })
    }
  }, [selected])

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
    const fallback = draft.label.trim() || `Room ${index + 1}`
    const room: Room = {
      id: roomIdFor(draft.label, rooms),
      label: fallback,
      shortLabel: draft.shortLabel.trim() || fallback,
      sceneIds: draft.sceneIds,
      planHotspot: { x: point.x, y: point.y, label: fallback },
    }
    onChange([...rooms, room])
    setSelected(index)
    setDraft(emptyDraft)
    setPlacing(false)
  }

  const movePoint = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragging === null) return
    const point = pointFromEvent(event)
    if (point) moveHotspot(dragging, point.x, point.y)
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div>
        <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
          {placing ? (
            <>
              <span className="rounded-full bg-brand-500/15 px-3 py-1.5 font-semibold text-brand-300">
                Click the plan to place “{draft.label.trim() || 'new room'}”
              </span>
              <button type="button" onClick={() => setPlacing(false)} className="text-bone-400 hover:text-white">
                Cancel
              </button>
            </>
          ) : (
            <Button size="sm" variant="secondary" onClick={() => setPlacing(true)} disabled={disabled}>
              Place a room
            </Button>
          )}
          <span className="text-bone-500">or click anywhere on the plan to drop a room and fill it in afterwards</span>
        </div>

        {image ? (
          <div
            className={`max-h-[520px] overflow-hidden rounded-2xl border border-white/12 bg-ink-950 ${
              placing ? 'ring-2 ring-brand-500' : ''
            }`}
          >
            {/* The measured surface is the image itself, so a click and every
                marker use the same 0–1 frame as the public floor plan. */}
            <div
              ref={surfaceRef}
              onPointerDown={addRoom}
              onPointerMove={movePoint}
              onPointerUp={() => setDragging(null)}
              onPointerLeave={() => setDragging(null)}
              className="relative mx-auto w-fit cursor-crosshair select-none"
            >
              <img
                src={image}
                alt="Floor plan"
                className="block max-h-[520px] w-auto max-w-full"
                draggable={false}
              />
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
          </div>
        ) : (
          <Notice tone="info">Set a floor plan image to place room hotspots.</Notice>
        )}
        <p className="mt-2 text-xs text-bone-400">
          Each room stores its plan position, the labels shown on the plan and in the navigator, and the 360 scenes
          that belong to it. Drag a marker to reposition it.
        </p>
      </div>

      <div ref={listRef} className="max-h-[620px] space-y-2 overflow-y-auto pr-1 text-xs">
        <div className={`rounded-xl border p-3 ${placing ? 'border-brand-400/60 bg-white/[0.06]' : 'border-white/10 bg-white/[0.02]'}`}>
          <p className="text-[0.6rem] font-semibold uppercase tracking-[0.16em] text-bone-400">New room</p>
          <label className="mt-2 block">
            <span className={labelClass}>Label</span>
            <input
              value={draft.label}
              onChange={(event) => setDraft({ ...draft, label: event.target.value })}
              placeholder="Living room"
              className={`mt-1 h-9 ${inputClass}`}
              disabled={disabled}
            />
          </label>
          <label className="mt-2 block">
            <span className={labelClass}>Short label</span>
            <input
              value={draft.shortLabel}
              onChange={(event) => setDraft({ ...draft, shortLabel: event.target.value })}
              placeholder="Living"
              className={`mt-1 h-9 ${inputClass}`}
              disabled={disabled}
            />
          </label>
          <div className="mt-2">
            <span className={labelClass}>360 scenes</span>
            <ScenePicker
              selected={draft.sceneIds}
              options={sceneOptions}
              onChange={(sceneIds) => setDraft({ ...draft, sceneIds })}
              disabled={disabled}
            />
          </div>
          <p className="mt-2 text-[0.6rem] text-bone-500">
            Fill this in, then press “Place a room” and click the plan. A plain click on the plan skips the form.
          </p>
        </div>

        {rooms.map((room, index) => (
          <div
            key={room.id}
            ref={(element) => {
              rowRefs.current[index] = element
            }}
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
              <ScenePicker
                selected={room.sceneIds ?? []}
                options={sceneOptions}
                onChange={(sceneIds) => updateRoom(index, { sceneIds })}
                disabled={disabled}
              />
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

/** Stable, readable room ids that follow the CMS conventions (`living`, `bedroom-2`). */
function roomIdFor(label: string, rooms: readonly Room[]): string {
  const base =
    label
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || `room-${Date.now().toString(36)}`

  if (!rooms.some((room) => room.id === base)) return base

  let index = 2
  while (rooms.some((room) => room.id === `${base}-${index}`)) index += 1
  return `${base}-${index}`
}
