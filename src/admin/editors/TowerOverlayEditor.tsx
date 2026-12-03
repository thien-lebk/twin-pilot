import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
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

const REFERENCE_WIDTH = 3840
const REFERENCE_HEIGHT = 2160

// Source overlay paths were authored in a 3840 x 2160 space.
const percentWidth = (width: number) => (Number(width) / REFERENCE_WIDTH) * 100
const percentHeight = (height: number) => (Number(height) / REFERENCE_HEIGHT) * 100

export function TowerOverlayEditor({ value, onChange, image, disabled }: Props) {
  const overlay = value && typeof value === 'object' && typeof value.path === 'string' ? value : null
  const surfaceRef = useRef<HTMLDivElement | null>(null)
  const [dragging, setDragging] = useState(false)

  const moveOverlay = (event: ReactPointerEvent) => {
    if (!dragging || !overlay) return
    const surface = surfaceRef.current
    if (!surface) return
    const rect = surface.getBoundingClientRect()
    onChange({
      ...overlay,
      x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
    })
  }

  const update = (patch: Partial<TowerOverlay>) => {
    if (!overlay) return
    onChange({ ...overlay, ...patch })
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div>
        {image ? (
          <div
            ref={surfaceRef}
            onPointerMove={moveOverlay}
            onPointerUp={() => setDragging(false)}
            onPointerLeave={() => setDragging(false)}
            className="relative select-none overflow-hidden rounded-2xl border border-white/12 bg-ink-950"
          >
            <img src={image} alt="Master plan" className="block w-full" draggable={false} />
            {overlay ? (
              <div
                onPointerDown={(event) => {
                  event.stopPropagation()
                  if (!disabled) setDragging(true)
                }}
                style={{
                  left: `${overlay.x * 100}%`,
                  top: `${overlay.y * 100}%`,
                  width: `${percentWidth(overlay.width)}%`,
                  height: `${percentHeight(overlay.height)}%`,
                }}
                className="absolute cursor-move"
              >
                <svg viewBox={overlay.viewBox} preserveAspectRatio="none" className="h-full w-full">
                  <path d={overlay.path} fill="rgba(179,18,27,0.32)" stroke="#ff5a63" strokeWidth="4" />
                </svg>
              </div>
            ) : (
              <div className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-xs text-bone-300">
                No overlay path stored for this tower.
              </div>
            )}
          </div>
        ) : (
          <Notice tone="info">No master plan image is set for this project, so the overlay cannot be previewed.</Notice>
        )}
        <p className="mt-2 text-xs text-bone-400">Drag the shape on the master plan to reposition it. Size and path are set on the right.</p>
      </div>

      <div className="space-y-2 text-xs">
        {overlay ? (
          <>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className={labelClass}>X (0–1)</span>
                <input type="number" step="0.001" value={overlay.x} onChange={(event) => update({ x: Number(event.target.value) })} disabled={disabled} className={`mt-1 h-9 ${inputClass}`} />
              </label>
              <label className="block">
                <span className={labelClass}>Y (0–1)</span>
                <input type="number" step="0.001" value={overlay.y} onChange={(event) => update({ y: Number(event.target.value) })} disabled={disabled} className={`mt-1 h-9 ${inputClass}`} />
              </label>
              <label className="block">
                <span className={labelClass}>Width (px)</span>
                <input type="number" step="1" value={overlay.width} onChange={(event) => update({ width: Number(event.target.value) })} disabled={disabled} className={`mt-1 h-9 ${inputClass}`} />
              </label>
              <label className="block">
                <span className={labelClass}>Height (px)</span>
                <input type="number" step="1" value={overlay.height} onChange={(event) => update({ height: Number(event.target.value) })} disabled={disabled} className={`mt-1 h-9 ${inputClass}`} />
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
          <button
            type="button"
            onClick={() => onChange({ path: '', viewBox: '0 0 100 100', x: 0.5, y: 0.5, width: 400, height: 300 })}
            disabled={disabled}
            className="rounded-full border border-white/15 px-3 py-1.5 text-bone-200 hover:border-white/30 hover:text-white disabled:opacity-40"
          >
            Add empty overlay
          </button>
        )}
      </div>
    </div>
  )
}
