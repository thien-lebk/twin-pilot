import { useCallback, useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { ChevronDown, ChevronUp, Minus, Plus } from '../../components/ui/Icons'
import { cn } from '../../lib/cn'

type ZoomControlProps = {
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  className?: string
}

const TICKS = Array.from({ length: 9 }, (_, index) => index * 12.5)

const buttonClass =
  'flex size-8 items-center justify-center rounded-full transition hover:bg-white/60 disabled:cursor-not-allowed disabled:text-ink-950/30'

export function ZoomControl({ value, onChange, min = 1, max = 3, step = 0.25, className }: ZoomControlProps) {
  const trackRef = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)

  const clamp = useCallback((next: number) => Math.min(max, Math.max(min, next)), [max, min])
  const ratio = (value - min) / (max - min)

  const setFromPointer = (clientY: number) => {
    const track = trackRef.current
    if (!track) return
    const rect = track.getBoundingClientRect()
    if (rect.height === 0) return
    onChange(clamp(min + (1 - (clientY - rect.top) / rect.height) * (max - min)))
  }

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.preventDefault()
    dragging.current = true
    event.currentTarget.setPointerCapture(event.pointerId)
    setFromPointer(event.clientY)
  }

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return
    setFromPointer(event.clientY)
  }

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    dragging.current = false
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const jump = Math.max(step, (max - min) / 4)
    const next =
      event.key === 'ArrowUp' || event.key === 'ArrowRight'
        ? value + step
        : event.key === 'ArrowDown' || event.key === 'ArrowLeft'
          ? value - step
          : event.key === 'PageUp'
            ? value + jump
            : event.key === 'PageDown'
              ? value - jump
              : event.key === 'Home'
                ? min
                : event.key === 'End'
                  ? max
                  : null

    if (next === null) return
    event.preventDefault()
    onChange(clamp(next))
  }

  return (
    <div className={cn('unselectable', className)}>
      <div className="glass-panel flex flex-col items-center rounded-full text-ink-950">
        <button
          type="button"
          aria-label="Zoom in"
          onClick={() => onChange(clamp(value + step * 2))}
          disabled={value >= max}
          className={cn(buttonClass, 'mb-4')}
        >
          <Plus className="size-4" />
        </button>

        <div className="flex h-[6.3rem] w-[1.62rem] items-center justify-center py-3 md:h-28 md:w-8">
          <div
            ref={trackRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="relative h-[5.4rem] w-[1.0125rem] touch-none md:h-24 md:w-5"
          >
            {TICKS.map((top) => (
              <span
                key={top}
                aria-hidden="true"
                style={{ top: `${top}%` }}
                className="absolute left-1/2 h-px w-2 -translate-x-1/2 rounded-full bg-ink-950/35"
              />
            ))}
            <button
              type="button"
              role="slider"
              aria-label="Zoom level"
              aria-valuemin={min}
              aria-valuemax={max}
              aria-valuenow={Number(value.toFixed(2))}
              aria-valuetext={`${value.toFixed(2)}×`}
              aria-orientation="vertical"
              onKeyDown={handleKeyDown}
              style={{ top: `${(1 - ratio) * 100}%` }}
              className="primary-gradient-button primary-gradient-button--thumb absolute left-1/2 h-[2.7rem]! w-[2.7rem]! -translate-x-1/2 -translate-y-1/2 touch-none flex-col justify-between md:h-12! md:w-12!"
            >
              <ChevronUp className="-mb-1 size-5" />
              <ChevronDown className="-mt-1 size-5" />
            </button>
          </div>
        </div>

        <button
          type="button"
          aria-label="Zoom out"
          onClick={() => onChange(clamp(value - step * 2))}
          disabled={value <= min}
          className={cn(buttonClass, 'mt-4')}
        >
          <Minus className="size-4" />
        </button>
      </div>
    </div>
  )
}
