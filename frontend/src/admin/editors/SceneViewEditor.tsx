import { useEffect, useRef, useState } from 'react'
import { Viewer } from '@photo-sphere-viewer/core'
import '@photo-sphere-viewer/core/index.css'
import { Button } from '../../components/ui/Button'
import type { SceneView } from '../../data/types'

type Props = {
  value: SceneView | null
  onChange: (value: SceneView | null) => void
  panoramaSrc: string
  sceneTitle: string
  disabled?: boolean
}

const toRadians = (value: number) => (value * Math.PI) / 180
const toDegrees = (value: number) => (value * 180) / Math.PI
const round = (value: number) => Math.round(value * 10) / 10

function normalize(value: unknown): SceneView | null {
  if (!value || typeof value !== 'object') return null
  const candidate = value as { yaw?: unknown; pitch?: unknown; zoom?: unknown }
  if (typeof candidate.yaw !== 'number' || typeof candidate.pitch !== 'number') return null
  return {
    yaw: candidate.yaw,
    pitch: candidate.pitch,
    zoom: typeof candidate.zoom === 'number' ? candidate.zoom : null,
  }
}

/**
 * Authors the camera a 360° scene opens on. The author drags the panorama to the
 * view they want, then stores where the camera is; the public viewer starts there
 * (and "Reset view" returns there).
 */
export function SceneViewEditor({ value, onChange, panoramaSrc, sceneTitle, disabled }: Props) {
  const view = normalize(value)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const viewerRef = useRef<Viewer | null>(null)
  const [error, setError] = useState('')
  const [live, setLive] = useState<{ yaw: number; pitch: number; zoom: number } | null>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container || !panoramaSrc) return
    let viewer: Viewer | null = null
    let cancelled = false

    // Defer one task so React StrictMode's development double-mount does not
    // destroy a WebGL viewer while it is still loading.
    const timer = window.setTimeout(() => {
      if (cancelled) return
      const start = value
      const created = new Viewer({
        container,
        panorama: panoramaSrc,
        navbar: false,
        loadingTxt: '',
        defaultYaw: start ? toRadians(start.yaw) : 0,
        defaultPitch: start ? toRadians(start.pitch) : 0,
        defaultZoomLvl: start?.zoom ?? 40,
        moveSpeed: 1.1,
        touchmoveTwoFingers: false,
        mousewheelCtrlKey: false,
      })
      viewer = created
      viewerRef.current = created

      const report = () => {
        const position = created.getPosition()
        setLive({
          yaw: round(((toDegrees(position.yaw) % 360) + 360) % 360),
          pitch: round(toDegrees(position.pitch)),
          zoom: round(created.getZoomLevel()),
        })
      }
      created.addEventListener('position-updated', report)
      created.addEventListener('zoom-updated', report)
      created.addEventListener('panorama-error', () => setError('Panorama could not be loaded.'))
      report()
    }, 0)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
      viewer?.destroy()
      viewerRef.current = null
    }
    // The panorama is re-created only when the source changes; the stored view is
    // applied through the animation effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panoramaSrc])

  const look = (next: SceneView) => {
    setLive({ yaw: next.yaw, pitch: next.pitch, zoom: next.zoom ?? 40 })
    viewerRef.current?.animate({
      yaw: toRadians(next.yaw),
      pitch: toRadians(next.pitch),
      zoom: next.zoom ?? 40,
      speed: '30rpm',
    })
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div>
        <div className="relative overflow-hidden rounded-2xl border border-white/12 bg-ink-950">
          <div ref={containerRef} className="h-[340px] w-full" />
          <div className="pointer-events-none absolute left-3 top-3 rounded-full bg-ink-950/80 px-3 py-1 text-[0.6rem] uppercase tracking-[0.14em] text-bone-300">
            {sceneTitle || 'Panorama'}
          </div>
          {view ? (
            <div className="pointer-events-none absolute right-3 top-3 rounded-full bg-brand-500/90 px-3 py-1 text-[0.6rem] uppercase tracking-[0.14em] text-white">
              Default view set
            </div>
          ) : null}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
          <Button
            size="sm"
            onClick={() => live && onChange({ yaw: live.yaw, pitch: live.pitch, zoom: live.zoom })}
            disabled={disabled || !live}
          >
            Use this view as the default
          </Button>
          {view ? (
            <>
              <Button size="sm" variant="secondary" onClick={() => look(view)} disabled={disabled}>
                Preview the default
              </Button>
              <Button size="sm" variant="ghost" onClick={() => onChange(null)} disabled={disabled}>
                Clear
              </Button>
            </>
          ) : null}
          {error ? <span className="text-red-300">{error}</span> : null}
        </div>
      </div>

      <div className="space-y-3">
        <p className="text-xs leading-5 text-bone-400">
          Drag the panorama to the framing the tour should open on, then <strong className="text-bone-100">Use this
          view</strong>. The visitor starts here, and <em>Reset view</em> comes back to it.
        </p>
        <dl className="grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-white/4 px-3 py-2 text-center">
          <div>
            <dt className="text-[0.55rem] uppercase tracking-[0.14em] text-bone-500">Yaw</dt>
            <dd className="mt-0.5 text-sm tabular-nums text-bone-100">{view ? `${view.yaw}°` : '—'}</dd>
          </div>
          <div>
            <dt className="text-[0.55rem] uppercase tracking-[0.14em] text-bone-500">Pitch</dt>
            <dd className="mt-0.5 text-sm tabular-nums text-bone-100">{view ? `${view.pitch}°` : '—'}</dd>
          </div>
          <div>
            <dt className="text-[0.55rem] uppercase tracking-[0.14em] text-bone-500">Zoom</dt>
            <dd className="mt-0.5 text-sm tabular-nums text-bone-100">
              {view?.zoom === null || view?.zoom === undefined ? '—' : `${view.zoom}%`}
            </dd>
          </div>
        </dl>
        <p className="text-[0.62rem] leading-4 text-bone-500">
          Live camera: {live ? `${live.yaw}° yaw · ${live.pitch}° pitch · ${live.zoom}% zoom` : 'loading…'}
        </p>
        {view ? null : (
          <p className="rounded-xl border border-amber-200/20 bg-amber-200/5 px-3 py-2 text-[0.62rem] leading-5 text-amber-100/80">
            No default view yet — the viewer decides where the scene opens.
          </p>
        )}
      </div>
    </div>
  )
}
