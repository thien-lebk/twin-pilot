import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Notice, inputClass, labelClass, textareaClass } from '../ui'

export type TowerOverlay = {
  path: string
  viewBox: string
  x: number
  y: number
  width: number
  height: number
}

type Props = {
  value: TowerOverlay | null
  onChange: (value: TowerOverlay | null) => void
  image: string
  disabled?: boolean
}

type Point = [number, number]

// `x`, `y`, `width` and `height` are fractions of the master plan (0..1), which
// is how the public stage renders them inside its 100 x 100 view box.
const toPercent = (fraction: number) => Number(fraction) * 100
const fromPercent = (percent: number) => Number(percent) / 100

const LOCAL_SIZE = 1000
const MIN_POINTS = 3
const MIN_DISTANCE = 0.003

const clamp = (value: number) => Math.min(1, Math.max(0, value))
const round = (value: number) => Math.round(value * 100) / 100

/** Turns a drawn polygon into the overlay payload the public stage expects. */
export function polygonToOverlay(points: readonly Point[]): TowerOverlay | null {
  if (points.length < MIN_POINTS) return null

  const xs = points.map(([x]) => x)
  const ys = points.map(([, y]) => y)
  const minX = Math.min(...xs)
  const minY = Math.min(...ys)
  const width = Math.max(Math.max(...xs) - minX, 1 / LOCAL_SIZE)
  const height = Math.max(Math.max(...ys) - minY, 1 / LOCAL_SIZE)

  const path = points
    .map(([x, y], index) => {
      const localX = round(((x - minX) / width) * LOCAL_SIZE)
      const localY = round(((y - minY) / height) * LOCAL_SIZE)
      return `${index === 0 ? 'M' : 'L'}${localX} ${localY}`
    })
    .join('')

  return {
    path: `${path}Z`,
    viewBox: `0 0 ${LOCAL_SIZE} ${LOCAL_SIZE}`,
    x: minX,
    y: minY,
    width,
    height,
  }
}

export function TowerOverlayEditor({ value, onChange, image, disabled }: Props) {
  const overlay = value && typeof value === 'object' && typeof value.path === 'string' ? value : null
  const surfaceRef = useRef<HTMLDivElement | null>(null)
  const [dragging, setDragging] = useState(false)
  const [drawing, setDrawing] = useState(false)
  const [draft, setDraft] = useState<Point[]>([])

  const pointFromEvent = (event: ReactPointerEvent): Point | null => {
    const surface = surfaceRef.current
    if (!surface) return null
    const rect = surface.getBoundingClientRect()
    return [clamp((event.clientX - rect.left) / rect.width), clamp((event.clientY - rect.top) / rect.height)]
  }

  const moveOverlay = (event: ReactPointerEvent) => {
    if (!dragging || !overlay || drawing) return
    const point = pointFromEvent(event)
    if (point) onChange({ ...overlay, x: point[0], y: point[1] })
  }

  const startDrawing = () => {
    setDragging(false)
    setDraft([])
    setDrawing(true)
  }

  const cancelDrawing = () => {
    setDrawing(false)
    setDraft([])
  }

  const finishDrawing = () => {
    const next = polygonToOverlay(draft)
    if (!next) return
    onChange(next)
    cancelDrawing()
  }

  useEffect(() => {
    if (!drawing) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') cancelDrawing()
      if (event.key === 'Enter') finishDrawing()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const update = (patch: Partial<TowerOverlay>) => {
    if (!overlay) return
    onChange({ ...overlay, ...patch })
  }

  const draftPolygon = draft.map(([x, y]) => `${toPercent(x)},${toPercent(y)}`).join(' ')

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div>
        {image ? (
          <>
            <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
              {drawing ? (
                <>
                  <Button size="sm" onClick={finishDrawing} disabled={draft.length < MIN_POINTS}>
                    Finish shape ({draft.length})
                  </Button>
                  <button
                    type="button"
                    onClick={() => setDraft((current) => current.slice(0, -1))}
                    disabled={draft.length === 0}
                    className="rounded-full border border-white/15 px-3 py-1.5 text-bone-200 hover:border-white/30 hover:text-white disabled:opacity-40"
                  >
                    Undo point
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraft([])}
                    disabled={draft.length === 0}
                    className="rounded-full border border-white/15 px-3 py-1.5 text-bone-200 hover:border-white/30 hover:text-white disabled:opacity-40"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={cancelDrawing}
                    className="text-xs text-bone-400 hover:text-white"
                  >
                    Cancel
                  </button>
                  <span className="text-bone-500">Click the plan to place corners · Enter finishes · Esc cancels</span>
                </>
              ) : (
                <Button size="sm" variant="secondary" onClick={startDrawing} disabled={disabled}>
                  {overlay ? 'Redraw shape' : 'Draw shape'}
                </Button>
              )}
            </div>

            <div
              ref={surfaceRef}
              onPointerDown={(event) => {
                if (!drawing) return
                event.stopPropagation()
                const point = pointFromEvent(event)
                if (!point) return
                setDraft((current) => {
                  const last = current[current.length - 1]
                  if (last && Math.abs(last[0] - point[0]) < MIN_DISTANCE && Math.abs(last[1] - point[1]) < MIN_DISTANCE) {
                    return current
                  }
                  return [...current, point]
                })
              }}
              onPointerMove={moveOverlay}
              onPointerUp={() => setDragging(false)}
              onPointerLeave={() => setDragging(false)}
              className={`relative select-none overflow-hidden rounded-2xl border border-white/12 bg-ink-950 ${
                drawing ? 'cursor-crosshair' : ''
              }`}
            >
              <img src={image} alt="Master plan" className="block w-full" draggable={false} />

              {overlay ? (
                <div
                  onPointerDown={(event) => {
                    event.stopPropagation()
                    if (!disabled && !drawing) setDragging(true)
                  }}
                  style={{
                    left: `${toPercent(overlay.x)}%`,
                    top: `${toPercent(overlay.y)}%`,
                    width: `${toPercent(overlay.width)}%`,
                    height: `${toPercent(overlay.height)}%`,
                  }}
                  className={`absolute ${drawing ? 'pointer-events-none opacity-40' : 'cursor-move'}`}
                >
                  <svg viewBox={overlay.viewBox} preserveAspectRatio="none" className="h-full w-full">
                    <path d={overlay.path} fill="rgba(179,18,27,0.32)" stroke="#ff5a63" strokeWidth="4" />
                  </svg>
                </div>
              ) : null}

              {drawing ? (
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full">
                  {draft.length > 1 ? (
                    <polygon
                      points={draftPolygon}
                      fill="rgba(179,18,27,0.28)"
                      stroke="#ff5a63"
                      strokeWidth="0.4"
                      vectorEffect="non-scaling-stroke"
                    />
                  ) : null}
                </svg>
              ) : null}

              {drawing
                ? draft.map(([x, y], index) => (
                    <span
                      key={`${x}-${y}-${index}`}
                      style={{ left: `${toPercent(x)}%`, top: `${toPercent(y)}%` }}
                      className="pointer-events-none absolute grid h-5 w-5 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white bg-brand-500 text-[0.55rem] font-semibold text-white"
                    >
                      {index + 1}
                    </span>
                  ))
                : null}

              {!overlay && !drawing ? (
                <div className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-xs text-bone-300">
                  No overlay shape stored for this tower.
                </div>
              ) : null}
            </div>
          </>
        ) : (
          <Notice tone="info">No master plan image is set for this project, so the overlay cannot be drawn.</Notice>
        )}
        <p className="mt-2 text-xs text-bone-400">
          Draw the tower outline on the plan, or drag an existing shape to reposition it. The shape is stored as a path
          inside its own box, exactly the way the public master plan renders it.
        </p>
      </div>

      <div className="space-y-2 text-xs">
        {overlay ? (
          <>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className={labelClass}>Left (%)</span>
                <input type="number" step="0.1" value={toPercent(overlay.x).toFixed(2)} onChange={(event) => update({ x: fromPercent(Number(event.target.value)) })} disabled={disabled} className={`mt-1 h-9 ${inputClass}`} />
              </label>
              <label className="block">
                <span className={labelClass}>Top (%)</span>
                <input type="number" step="0.1" value={toPercent(overlay.y).toFixed(2)} onChange={(event) => update({ y: fromPercent(Number(event.target.value)) })} disabled={disabled} className={`mt-1 h-9 ${inputClass}`} />
              </label>
              <label className="block">
                <span className={labelClass}>Width (%)</span>
                <input type="number" step="0.1" value={toPercent(overlay.width).toFixed(2)} onChange={(event) => update({ width: fromPercent(Number(event.target.value)) })} disabled={disabled} className={`mt-1 h-9 ${inputClass}`} />
              </label>
              <label className="block">
                <span className={labelClass}>Height (%)</span>
                <input type="number" step="0.1" value={toPercent(overlay.height).toFixed(2)} onChange={(event) => update({ height: fromPercent(Number(event.target.value)) })} disabled={disabled} className={`mt-1 h-9 ${inputClass}`} />
              </label>
            </div>
            <label className="block">
              <span className={labelClass}>View box</span>
              <input value={overlay.viewBox} onChange={(event) => update({ viewBox: event.target.value })} disabled={disabled} className={`mt-1 h-9 ${inputClass}`} />
            </label>
            <label className="block">
              <span className={labelClass}>SVG path</span>
              <textarea rows={5} value={overlay.path} onChange={(event) => update({ path: event.target.value })} disabled={disabled} spellCheck={false} className={`mt-1 font-mono text-[0.65rem] leading-5 ${textareaClass}`} />
            </label>
            <button type="button" onClick={() => onChange(null)} disabled={disabled} className="text-red-300 hover:text-red-200 disabled:opacity-40">
              Remove overlay
            </button>
          </>
        ) : (
          <p className="text-bone-400">
            No shape yet. Use “Draw shape” to trace the tower on the plan, then save the record.
          </p>
        )}
      </div>
    </div>
  )
}
