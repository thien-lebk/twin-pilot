import { useCallback, useEffect, useRef, useState } from 'react'
import { Viewer, events as coreEvents } from '@photo-sphere-viewer/core'
import { MarkersPlugin, events as markerEvents } from '@photo-sphere-viewer/markers-plugin'
import { AutorotatePlugin } from '@photo-sphere-viewer/autorotate-plugin'
import '@photo-sphere-viewer/core/index.css'
import '@photo-sphere-viewer/markers-plugin/index.css'
import type { Scene } from '../../data/types'
import { debugTransition as debug } from '../../lib/transitionDebug'
import { isTransitionRunning, whenTransitionIdle } from '../../lib/transitionState'
import { Button } from '../../components/ui/Button'
import { Compass, Expand, Help, Minimize, RotateReset, ZoomIn, ZoomOut } from '../../components/ui/Icons'

type PanoramaViewerProps = {
  scene: Scene
  onNavigate: (sceneId: string) => void
  onHelp?: () => void
  onViewChange?: (view: { yaw: number; pitch: number }) => void
  initialZoom?: number
  controlsClassName?: string
}

function initialZoom(): number {
  return typeof window !== 'undefined' && window.innerWidth < 640 ? 26 : 48
}

const toRadians = (degrees: number) => (degrees * Math.PI) / 180

/** Authored camera for the scene, or the viewer's own framing when none is set. */
function startView(scene: Scene, fallbackZoom: number): { yaw: number; pitch: number; zoom: number } {
  const view = scene.defaultView
  if (!view) return { yaw: 0, pitch: 0, zoom: fallbackZoom }
  return {
    yaw: toRadians(view.yaw),
    pitch: toRadians(view.pitch),
    zoom: view.zoom ?? fallbackZoom,
  }
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }
    return entities[character]
  })
}

function markerHtml(label: string): string {
  const safeLabel = escapeHtml(label)
  return `<div style="display:flex;flex-direction:column;align-items:center;gap:6px;cursor:pointer;">
    <span class="marker-dot"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7"/><path d="M7 7h10v10"/></svg></span>
    <span class="marker-label">${safeLabel}</span>
  </div>`
}

export function PanoramaViewer({
  scene,
  onNavigate,
  onHelp,
  onViewChange,
  initialZoom: initialZoomProp,
  controlsClassName,
}: PanoramaViewerProps) {
  const zoomLevel = initialZoomProp ?? initialZoom()
  const containerRef = useRef<HTMLDivElement | null>(null)
  const viewerRef = useRef<Viewer | null>(null)
  const markersRef = useRef<MarkersPlugin | null>(null)
  const sceneRef = useRef(scene)
  const loadedSceneIdRef = useRef(scene.id)
  const navigateRef = useRef(onNavigate)
  const viewChangeRef = useRef(onViewChange)
  const lastViewEmit = useRef(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [retryKey, setRetryKey] = useState(0)
  const [autorotate, setAutorotate] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)

  sceneRef.current = scene
  navigateRef.current = onNavigate
  viewChangeRef.current = onViewChange

  const applyMarkers = useCallback((nextScene: Scene) => {
    const plugin = markersRef.current
    if (!plugin) return
    plugin.setMarkers(
      nextScene.hotspots.map((hotspot) => ({
        id: hotspot.id,
        position: { yaw: `${hotspot.yaw}deg`, pitch: `${hotspot.pitch ?? 0}deg` },
        html: markerHtml(hotspot.label),
        size: { width: 120, height: 68 },
        anchor: 'center center',
        tooltip: hotspot.label,
      })),
    )
  }, [])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    setLoading(true)
    setError(false)
    setAutorotate(false)

    const current = sceneRef.current
    let viewer: Viewer | null = null
    let onFullscreen: (() => void) | null = null
    let cancelled = false
    let cancelWait: (() => void) | null = null

    const create = () => {
      if (cancelled) return
      loadedSceneIdRef.current = current.id

      const start = startView(current, zoomLevel)
      const createdViewer = new Viewer({
        container,
        panorama: current.src,
        caption: current.title,
        navbar: false,
        loadingTxt: '',
        loadingImg: current.preview,
        defaultYaw: start.yaw,
        defaultPitch: start.pitch,
        defaultZoomLvl: start.zoom,
        minFov: 32,
        maxFov: 95,
        moveSpeed: 1.1,
        zoomSpeed: 1.1,
        mousewheelCtrlKey: false,
        touchmoveTwoFingers: false,
        keyboard: 'fullscreen',
        defaultTransition: { effect: 'fade', speed: 650, rotation: false },
        plugins: [
          [MarkersPlugin, { clickEventOnMarker: false }],
          [AutorotatePlugin, { autorotateSpeed: '1.1rpm', autostartOnIdle: false, autostartDelay: 600000 }],
        ],
      })

      viewer = createdViewer
      viewerRef.current = createdViewer
      markersRef.current = createdViewer.getPlugin(MarkersPlugin)
      if (import.meta.env.DEV) {
        ;(window as Window & { __psv?: Viewer }).__psv = createdViewer
      }

      const emitView = () => {
        const position = createdViewer.getPosition()
        viewChangeRef.current?.({
          yaw: ((((position.yaw * 180) / Math.PI) % 360) + 360) % 360,
          pitch: (position.pitch * 180) / Math.PI,
        })
      }
      const onReady = () => {
        setLoading(false)
        createdViewer.getPlugin<AutorotatePlugin>(AutorotatePlugin).stop()
  
        applyMarkers(sceneRef.current)
        // The authored default view is applied at construction, so report it
        // once: the navigator cone would otherwise sit at 0° until the first drag.
        emitView()
        debug('panorama-ready', { scene: sceneRef.current.id, at: Math.round(performance.now()) })
      }
      const onLoaded = () => setLoading(false)
      const onPanoramaError = () => {
        setLoading(false)
        setError(true)
      }
      const onPositionUpdated = (event: coreEvents.PositionUpdatedEvent) => {
        if (!viewChangeRef.current) return
        const now = performance.now()
        if (now - lastViewEmit.current < 90) return
        lastViewEmit.current = now
        const yaw = ((((event.position.yaw * 180) / Math.PI) % 360) + 360) % 360
        viewChangeRef.current({ yaw, pitch: (event.position.pitch * 180) / Math.PI })
      }
      const onMarkerSelect = (event: markerEvents.SelectMarkerEvent) => {
        const hotspot = sceneRef.current.hotspots.find((item) => item.id === event.marker.id)
        if (hotspot) navigateRef.current(hotspot.targetSceneId)
      }
      onFullscreen = () => setFullscreen(Boolean(document.fullscreenElement))

      createdViewer.addEventListener('ready', onReady)
      createdViewer.addEventListener('panorama-loaded', onLoaded)
      createdViewer.addEventListener('panorama-error', onPanoramaError)
      createdViewer.addEventListener('position-updated', onPositionUpdated)
      createdViewer.getPlugin(MarkersPlugin).addEventListener('select-marker', onMarkerSelect)
      document.addEventListener('fullscreenchange', onFullscreen)
    }

    // Defer creation by one task so React StrictMode's development-only double
    // effect invocation does not destroy a WebGL viewer mid-load, and hold it
    // while a transition is on screen: building the viewer blocks the main
    // thread long enough to stall the frames of the move.
    const timer = window.setTimeout(() => {
      if (isTransitionRunning()) cancelWait = whenTransitionIdle(create)
      else create()
    }, 0)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
      cancelWait?.()
      if (onFullscreen) document.removeEventListener('fullscreenchange', onFullscreen)
      viewer?.destroy()
      viewerRef.current = null
      markersRef.current = null
    }
  }, [applyMarkers, retryKey, zoomLevel])

  useEffect(() => {
    if (loadedSceneIdRef.current === scene.id) return
    const viewer = viewerRef.current
    if (!viewer) return
    loadedSceneIdRef.current = scene.id
    let cancelled = false
    setLoading(true)
    const start = startView(scene, zoomLevel)
    const swapStartedAt = performance.now()
    debug('panorama-swap-start', { scene: scene.id, at: Math.round(swapStartedAt) })
    viewer
      .setPanorama(scene.src, {
        position: { yaw: start.yaw, pitch: start.pitch },
        zoom: start.zoom,
        transition: { effect: 'fade', speed: 520, rotation: false },
        showLoader: false,
      })
      .then(() => {
        if (cancelled) return
        debug('panorama-swap-done', {
          scene: scene.id,
          ms: Math.round(performance.now() - swapStartedAt),
        })
        setLoading(false)
        applyMarkers(scene)
        const position = viewer.getPosition()
        viewChangeRef.current?.({
          yaw: ((((position.yaw * 180) / Math.PI) % 360) + 360) % 360,
          pitch: (position.pitch * 180) / Math.PI,
        })
      })
      .catch(() => {
        if (!cancelled) {
          setLoading(false)
          setError(true)
        }
      })
    return () => {
      cancelled = true
    }
  }, [applyMarkers, scene, zoomLevel])

  const toggleAutorotate = () => {
    const viewer = viewerRef.current
    if (!viewer) return
    const plugin = viewer.getPlugin<AutorotatePlugin>(AutorotatePlugin)
    if (autorotate) {
      plugin.stop()
      setAutorotate(false)
    } else {
      plugin.start()
      setAutorotate(true)
    }
  }

  return (
    <div className="absolute inset-0 overflow-hidden bg-ink-950">
      <div ref={containerRef} className="absolute inset-0" aria-label={`${scene.title} 360 degree view`} />

      {loading ? (
        <div className="pointer-events-none absolute inset-0 z-10">
          {/* <img src={scene.preview} alt="" className="media-cover opacity-55 blur-sm" /> */}
          {/* <div className="absolute inset-0 bg-ink-950/35" /> */}
          {/* <div className="absolute inset-0 grid place-items-center">
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-ink-950/55 px-6 py-5 backdrop-blur-md">
              <Spinner className="h-6 w-6 animate-spin text-brand-400" />
              <p className="text-[0.58rem] font-semibold uppercase tracking-[0.22em] text-bone-200">Loading 360°</p>
            </div>
          </div> */}
        </div>
      ) : null}

      {error ? (
        <div className="absolute inset-0 z-20 grid place-items-center bg-ink-950/80 px-6 backdrop-blur-md">
          <div className="max-w-sm text-center">
            <p className="eyebrow mb-2 text-brand-400">Scene unavailable</p>
            <h2 className="text-2xl font-medium tracking-tight text-white">{scene.title}</h2>
            <p className="mt-2 text-sm leading-6 text-bone-300">
              The panorama could not be loaded. Check the media file and try again.
            </p>
            <Button className="mt-5" variant="secondary" onClick={() => setRetryKey((value) => value + 1)}>
              Retry
            </Button>
          </div>
        </div>
      ) : null}

      <div
        className={`absolute bottom-5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-white/15 bg-ink-950/45 p-1.5 backdrop-blur-xl sm:bottom-6 sm:left-auto sm:right-6 sm:translate-x-0 ${controlsClassName ?? ''}`}
      >
        <button
          type="button"
          onClick={() => viewerRef.current?.zoomOut()}
          aria-label="Zoom out"
          title="Zoom out"
          className="grid h-11 w-11 place-items-center rounded-full text-bone-100 transition-colors hover:bg-white/10 hover:text-white"
        >
          <ZoomOut className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => viewerRef.current?.zoomIn()}
          aria-label="Zoom in"
          title="Zoom in"
          className="grid h-11 w-11 place-items-center rounded-full text-bone-100 transition-colors hover:bg-white/10 hover:text-white"
        >
          <ZoomIn className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            const start = startView(sceneRef.current, zoomLevel)
            viewerRef.current?.animate({ yaw: start.yaw, pitch: start.pitch, zoom: start.zoom, speed: '1.2rpm' })
          }}
          aria-label="Reset view"
          title="Reset view"
          className="grid h-11 w-11 place-items-center rounded-full text-bone-100 transition-colors hover:bg-white/10 hover:text-white"
        >
          <RotateReset className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={toggleAutorotate}
          aria-label={autorotate ? 'Stop automatic rotation' : 'Start automatic rotation'}
          aria-pressed={autorotate}
          title={autorotate ? 'Stop automatic rotation' : 'Start automatic rotation'}
          className={`grid h-11 w-11 place-items-center rounded-full transition-colors ${
            autorotate ? 'bg-brand-500 text-white' : 'text-bone-100 hover:bg-white/10 hover:text-white'
          }`}
        >
          <Compass className={`h-4 w-4 ${autorotate ? 'animate-[spin_6s_linear_infinite]' : ''}`} />
        </button>
        <button
          type="button"
          onClick={() => viewerRef.current?.toggleFullscreen()}
          aria-label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          title={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          className="grid h-11 w-11 place-items-center rounded-full text-bone-100 transition-colors hover:bg-white/10 hover:text-white"
        >
          {fullscreen ? <Minimize className="h-4 w-4" /> : <Expand className="h-4 w-4" />}
        </button>
        {onHelp ? (
          <button
            type="button"
            onClick={onHelp}
            aria-label="How to navigate"
            title="How to navigate"
            className="grid h-11 w-11 place-items-center rounded-full text-bone-100 transition-colors hover:bg-white/10 hover:text-white"
          >
            <Help className="h-4 w-4" />
          </button>
        ) : null}
      </div>
    </div>
  )
}
