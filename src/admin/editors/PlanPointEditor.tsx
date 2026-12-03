import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Notice } from '../ui'

type Point = [number, number]

type Props = {
  value: Point[]
  onChange: (value: Point[]) => void
  image: string
  title: string
  disabled?: boolean
}

function normalize(value: unknown): Point[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((item): item is Point => Array.isArray(item) && item.length >= 2 && Number.isFinite(Number(item[0])) && Number.isFinite(Number(item[1])))
    .map((item) => [Number(item[0]), Number(item[1])])
}

const clamp = (value: number) => Math.min(1, Math.max(0, value))

export function PlanPointEditor({ value, onChange, image, title, disabled }: Props) {
  const points = normalize(value)
  const surfaceRef = useRef<HTMLDivElement | null>(null)
  const [dragging, setDragging] = useState<number | null>(null)

  const pointFromEvent = (event: ReactPointerEvent) => {
    const surface = surfaceRef.current
    if (!surface) return null
    const rect = surface.getBoundingClientRect()
    return [clamp((event.clientX - rect.left) / rect.width), clamp((event.clientY - rect.top) / rect.height)] as Point
  }

  const addPoint = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled || dragging !== null) return
    const point = pointFromEvent(event)
    if (point) onChange([...points, point])
  }

  const movePoint = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragging === null) return
    const point = pointFromEvent(event)
    if (!point) return
    onChange(points.map((current, index) => (index === dragging ? point : current)))
  }

  const polygon = points.map(([x, y]) => `${x * 100},${y * 100}`).join(' ')

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_260px]">
      <div>
        {image ? (
          <div
            ref={surfaceRef}
            onPointerDown={addPoint}
            onPointerMove={movePoint}
            onPointerUp={() => setDragging(null)}
            onPointerLeave={() => setDragging(null)}
            className="relative cursor-crosshair overflow-hidden rounded-2xl border border-white/12 bg-ink-950 select-none"
          >
            <img src={image} alt={title} className="block w-full" draggable={false} />
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full">
              {points.length > 1 ? (
                <polygon points={polygon} fill="rgba(179,18,27,0.28)" stroke="#ff5a63" strokeWidth="0.4" />
              ) : null}
            </svg>
            {points.map(([x, y], index) => (
              <button
                key={`${x}-${y}-${index}`}
                type="button"
                onPointerDown={(event) => {
                  event.stopPropagation()
                  if (!disabled) setDragging(index)
                }}
                style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
                className="absolute grid h-6 w-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white bg-brand-500 text-[0.6rem] font-semibold text-white shadow-lg"
                aria-label={`Point ${index + 1}`}
              >
                {index + 1}
              </button>
            ))}
            <div className="pointer-events-none absolute left-3 top-3 rounded-full bg-ink-950/80 px-3 py-1 text-[0.6rem] uppercase tracking-[0.14em] text-bone-300">
              {title}
            </div>
          </div>
        ) : (
          <Notice tone="info">No master plan image is set for this project, so the outline cannot be shown.</Notice>
        )}
        <p className="mt-2 text-xs text-bone-400">
          Click the plan to add a corner, drag a numbered handle to move it. The outline follows the click order.
        </p>
      </div>
      <div className="space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-bone-300">{points.length} corners</span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={disabled || points.length === 0}
              onClick={() => onChange(points.slice(0, -1))}
              className="text-bone-300 hover:text-white disabled:opacity-40"
            >
              Undo
            </button>
            <button
              type="button"
              disabled={disabled || points.length === 0}
              onClick={() => onChange([])}
              className="text-red-300 hover:text-red-200 disabled:opacity-40"
            >
              Clear
            </button>
          </div>
        </div>
        <div className="max-h-[280px] space-y-1 overflow-y-auto rounded-xl border border-white/10 bg-white/[0.02] p-2">
          {points.length === 0 ? <p className="px-1 py-2 text-bone-500">No corners yet.</p> : null}
          {points.map((point, index) => (
            <div key={index} className="flex items-center justify-between gap-2 rounded-lg px-1 py-1 hover:bg-white/5">
              <span className="tabular-nums text-bone-300">
                {index + 1}. {point[0].toFixed(4)}, {point[1].toFixed(4)}
              </span>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChange(points.filter((_current, current) => current !== index))}
                className="text-red-300 disabled:opacity-40"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
