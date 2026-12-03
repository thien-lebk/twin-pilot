import { useEffect, useMemo, useRef, useState } from 'react'
import { Viewer, events as coreEvents } from '@photo-sphere-viewer/core'
import { MarkersPlugin } from '@photo-sphere-viewer/markers-plugin'
import '@photo-sphere-viewer/core/index.css'
import '@photo-sphere-viewer/markers-plugin/index.css'
import { Button } from '../../components/ui/Button'
import { inputClass, labelClass } from '../ui'

export type Hotspot = {
  id: string
  targetSceneId: string
  yaw: number
  pitch?: number
  label: string
}

type Option = { value: string; label: string }

type Props = {
  value: Hotspot[]
  onChange: (value: Hotspot[]) => void
  panoramaSrc: string
  sceneTitle: string
  targetScenes: Option[]
  disabled?: boolean
}

const toRadians = (value: number) => (value * Math.PI) / 180
const toDegrees = (value: number) => (value * 180) / Math.PI

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`)
}

function markerHtml(index: number, label: string, active: boolean, warn = false): string {
  const border = warn ? '#fbbf24' : 'rgba(255,255,255,0.85)'
  return `<div style="display:flex;flex-direction:column;align-items:center;gap:4px;cursor:pointer;opacity:${active ? 1 : 0.7}">
    <span style="display:grid;place-items:center;width:26px;height:26px;border-radius:999px;background:${active ? '#b3121b' : '#0f1115'};border:2px solid ${border};color:#fff;font:600 11px/1 system-ui">${index}</span>
    <span style="max-width:130px;padding:2px 6px;border-radius:6px;background:rgba(9,10,13,0.82);color:#f7f4ef;font:500 10px/1.3 system-ui;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(label)}</span>
  </div>`
}

function normalize(value: unknown): Hotspot[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is Hotspot => Boolean(item) && typeof item === 'object' && 'yaw' in (item as object))
}

export function SceneHotspotEditor({ value, onChange, panoramaSrc, sceneTitle, targetScenes, disabled }: Props) {
  const hotspots = useMemo(() => normalize(value), [value])
  const containerRef = useRef<HTMLDivElement | null>(null)
  const viewerRef = useRef<Viewer | null>(null)
  const markersRef = useRef<MarkersPlugin | null>(null)
  const hotspotsRef = useRef(hotspots)
  const targetScenesRef = useRef(targetScenes)
  const onChangeRef = useRef(onChange)
  const disabledRef = useRef(disabled)
  const addModeRef = useRef(true)
  const [addMode, setAddMode] = useState(true)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [error, setError] = useState('')

  hotspotsRef.current = hotspots
  targetScenesRef.current = targetScenes
  onChangeRef.current = onChange
  disabledRef.current = disabled
  addModeRef.current = addMode

  useEffect(() => {
    const container = containerRef.current
    if (!container || !panoramaSrc) return
    let viewer: Viewer | null = null
    let cancelled = false

    // Defer one task so React StrictMode's development double-mount does not
    // destroy a WebGL viewer while it is still loading.
    const timer = window.setTimeout(() => {
      if (cancelled) return
      const created = new Viewer({
        container,
        panorama: panoramaSrc,
        navbar: false,
        loadingTxt: '',
        defaultZoomLvl: 40,
        moveSpeed: 1.1,
        touchmoveTwoFingers: false,
        mousewheelCtrlKey: false,
        plugins: [[MarkersPlugin, { clickEventOnMarker: false }]],
      })
      viewer = created
      viewerRef.current = created
      markersRef.current = created.getPlugin(MarkersPlugin)

      created.addEventListener('click', (event: coreEvents.ClickEvent) => {
        if (!addModeRef.current || disabledRef.current) return
        const position = created.dataHelper.viewerCoordsToSphericalCoords({
          x: event.data.viewerX,
          y: event.data.viewerY,
        })
        const next = hotspotsRef.current
        const hotspot: Hotspot = {
          id: `hotspot-${Date.now().toString(36)}`,
          targetSceneId: '',
          yaw: Math.round(toDegrees(position.yaw)),
          pitch: Math.round(toDegrees(position.pitch)),
          label: `Hotspot ${next.length + 1}`,
        }
        onChangeRef.current([...next, hotspot])
        setSelectedId(hotspot.id)
      })
      created.addEventListener('panorama-error', () => setError('Panorama could not be loaded.'))
    }, 0)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
      viewer?.destroy()
      viewerRef.current = null
      markersRef.current = null
    }
  }, [panoramaSrc])

  useEffect(() => {
    if (!markersRef.current) return
    markersRef.current.setMarkers(
      hotspots.map((hotspot, index) => ({
        id: hotspot.id,
        position: { yaw: `${hotspot.yaw}deg`, pitch: `${hotspot.pitch ?? 0}deg` },
        html: markerHtml(index + 1, hotspot.label || 'Untitled', hotspot.id === selectedId, !hotspot.targetSceneId),
        size: { width: 140, height: 62 },
        anchor: 'center center',
        tooltip: { content: hotspot.label || 'Untitled', position: 'top center' },
      })),
    )
  }, [hotspots, selectedId])

  const update = (index: number, patch: Partial<Hotspot>) => {
    onChange(hotspots.map((hotspot, current) => (current === index ? { ...hotspot, ...patch } : hotspot)))
  }

  const remove = (index: number) => {
    onChange(hotspots.filter((_hotspot, current) => current !== index))
  }

  const lookAt = (hotspot: Hotspot) => {
    setSelectedId(hotspot.id)
    viewerRef.current?.animate({
      yaw: toRadians(hotspot.yaw),
      pitch: toRadians(hotspot.pitch ?? 0),
      speed: '8rpm',
      zoom: 45,
    })
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div>
        <div className="relative overflow-hidden rounded-2xl border border-white/12 bg-ink-950">
          <div ref={containerRef} className="h-[380px] w-full" />
          <div className="pointer-events-none absolute left-3 top-3 rounded-full bg-ink-950/80 px-3 py-1 text-[0.6rem] uppercase tracking-[0.14em] text-bone-300">
            {sceneTitle || 'Panorama'}
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
          <Button
            size="sm"
            variant={addMode ? 'primary' : 'secondary'}
            onClick={() => setAddMode((current) => !current)}
            disabled={disabled}
          >
            {addMode ? 'Click panorama to add hotspot' : 'Add mode off'}
          </Button>
          <span className="text-bone-400">{hotspots.length} hotspots</span>
          {error ? <span className="text-red-300">{error}</span> : null}
        </div>
      </div>

      <div className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
        {hotspots.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/15 px-3 py-6 text-center text-xs text-bone-400">
            No hotspots yet. Click the panorama to place one.
          </p>
        ) : null}
        {hotspots.map((hotspot, index) => (
          <div
            key={hotspot.id}
            className={`rounded-xl border p-3 transition-colors ${
              hotspot.id === selectedId ? 'border-brand-400/60 bg-white/[0.06]' : 'border-white/10 bg-white/[0.02]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <button type="button" onClick={() => lookAt(hotspot)} className="flex items-center gap-2 text-xs font-semibold text-white">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-brand-500 text-[0.65rem]">{index + 1}</span>
                Look here
              </button>
              <button
                type="button"
                onClick={() => remove(index)}
                disabled={disabled}
                className="text-xs text-red-300 hover:text-red-200 disabled:opacity-40"
              >
                Remove
              </button>
            </div>
            <label className="mt-2 block">
              <span className={labelClass}>Label</span>
              <input
                value={hotspot.label}
                onChange={(event) => update(index, { label: event.target.value })}
                className={`mt-1 h-9 ${inputClass}`}
                disabled={disabled}
              />
            </label>
            <label className="mt-2 block">
              <span className={labelClass}>Goes to scene</span>
              <select
                value={hotspot.targetSceneId}
                onChange={(event) => {
                  const targetSceneId = event.target.value
                  const chosen = targetScenesRef.current.find((scene) => scene.value === targetSceneId)
                  const shouldRelabel = /^Hotspot \d+$/.test(hotspot.label)
                  update(index, {
                    targetSceneId,
                    ...(shouldRelabel && chosen ? { label: chosen.label } : {}),
                  })
                }}
                className={`mt-1 h-9 ${inputClass}`}
                disabled={disabled}
              >
                <option value="">— None —</option>
                {targetScenes.map((scene) => (
                  <option key={scene.value} value={scene.value}>{scene.label}</option>
                ))}
              </select>
              {hotspot.targetSceneId ? null : (
                <span className="mt-1 block text-[0.6rem] text-amber-300">Pick a scene so the hotspot has somewhere to go.</span>
              )}
            </label>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <label className="block">
                <span className={labelClass}>Yaw</span>
                <input
                  type="number"
                  value={hotspot.yaw}
                  onChange={(event) => update(index, { yaw: Number(event.target.value) })}
                  className={`mt-1 h-9 ${inputClass}`}
                  disabled={disabled}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Pitch</span>
                <input
                  type="number"
                  value={hotspot.pitch ?? 0}
                  onChange={(event) => update(index, { pitch: Number(event.target.value) })}
                  className={`mt-1 h-9 ${inputClass}`}
                  disabled={disabled}
                />
              </label>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
