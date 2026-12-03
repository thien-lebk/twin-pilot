import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import mapboxgl from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'
import type { GlobeProject, GlobeView } from './discoveryData'
import { initialGlobeView, projectFocusView, projectMassing, uae, uaeFocusView } from './discoveryData'

export type GlobeMapState = 'loading' | 'ready' | 'error'

export type MapboxGlobeHandle = {
  resetView: () => void
  focusUae: () => void
  focusProject: () => void
}

type MapboxGlobeProps = {
  project: GlobeProject
  onUaeSelect: () => void
  onProjectSelect: () => void
  onStateChange: (state: GlobeMapState) => void
}

const accessToken = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN?.trim()

export function hasMapboxToken(): boolean {
  return Boolean(accessToken)
}

function uaeFlagElement(onSelect: () => void): HTMLButtonElement {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'globe-flag-marker'
  button.setAttribute('aria-label', `Explore ${uae.name}`)
  button.innerHTML = `
    <span class="globe-flag-marker__pulse" aria-hidden="true"></span>
    <span class="globe-flag-marker__flag" aria-hidden="true">
      <svg viewBox="0 0 30 20" role="presentation">
        <rect width="30" height="20" fill="#ffffff"></rect>
        <rect width="30" height="6.67" fill="#00732f"></rect>
        <rect y="13.33" width="30" height="6.67" fill="#000000"></rect>
        <rect width="8" height="20" fill="#ff0000"></rect>
      </svg>
    </span>
    <span class="globe-flag-marker__copy">
      <span class="globe-flag-marker__label">United Arab Emirates</span>
      <span class="globe-flag-marker__hint">Explore projects</span>
    </span>
  `
  button.addEventListener('click', (event) => {
    event.stopPropagation()
    onSelect()
  })
  return button
}

function projectMarkerElement(project: GlobeProject, onSelect: () => void): HTMLButtonElement {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'project-3d-marker'
  button.setAttribute('aria-label', `Open ${project.name} project`)
  button.style.display = 'none'
  button.innerHTML = `
    <span class="project-3d-marker__visual">
      <span class="project-3d-marker__pulse" aria-hidden="true"></span>
      <span class="project-3d-marker__icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M4 21V7l8-4 8 4v14"></path>
          <path d="M9 21v-6h6v6"></path>
          <path d="M8 10h.01M12 10h.01M16 10h.01M8 13h.01M12 13h.01M16 13h.01"></path>
        </svg>
      </span>
    </span>
    <span class="project-3d-marker__label">${project.name}</span>
  `
  button.addEventListener('click', (event) => {
    event.stopPropagation()
    onSelect()
  })
  return button
}

function flyToProject(
  map: mapboxgl.Map,
  countryView: GlobeView,
  projectView: GlobeView,
  isCancelled: () => boolean,
  onSelect: () => void,
) {
  onSelect()
  map.flyTo({
    ...countryView,
    duration: 2500,
    essential: true,
    curve: 1.45,
  })
  map.once('moveend', () => {
    if (isCancelled()) return
    map.flyTo({
      ...projectView,
      duration: 4200,
      essential: true,
      curve: 1.55,
    })
  })
}

function addCountryHighlight(map: mapboxgl.Map, country: { center: [number, number]; countryCode: string }) {
  map.addSource('country-center', {
    type: 'geojson',
    data: {
      type: 'Feature',
      properties: {},
      geometry: { type: 'Point', coordinates: country.center },
    },
  })
  map.addLayer({
    id: 'country-glow',
    type: 'circle',
    source: 'country-center',
    paint: {
      'circle-radius': 28,
      'circle-color': '#d9c09a',
      'circle-opacity': 0.16,
      'circle-blur': 1,
    },
  })

  try {
    map.addSource('country-boundaries', {
      type: 'vector',
      url: 'mapbox://mapbox.country-boundaries-v1',
    })
    map.addLayer({
      id: 'country-fill',
      type: 'fill',
      source: 'country-boundaries',
      'source-layer': 'country_boundaries',
      filter: ['==', ['get', 'iso_3166_1'], country.countryCode],
      paint: {
        'fill-color': '#d9c09a',
        'fill-opacity': 0.16,
      },
    })
    map.addLayer({
      id: 'country-outline',
      type: 'line',
      source: 'country-boundaries',
      'source-layer': 'country_boundaries',
      filter: ['==', ['get', 'iso_3166_1'], country.countryCode],
      paint: {
        'line-color': '#e6d0a9',
        'line-width': 1.6,
        'line-opacity': 0.85,
      },
    })
  } catch {
    // The country-boundaries tileset is decorative; the flag and marker still work without it.
  }
}

function addProjectMassing(map: mapboxgl.Map, project: GlobeProject) {
  map.addSource('project-buildings', {
    type: 'geojson',
    data: projectMassing(project),
  })
  map.addLayer({
    id: 'project-buildings-3d',
    type: 'fill-extrusion',
    source: 'project-buildings',
    minzoom: 10,
    paint: {
      'fill-extrusion-color': ['coalesce', ['get', 'color'], '#ffffff'],
      'fill-extrusion-height': ['get', 'height'],
      'fill-extrusion-base': ['coalesce', ['get', 'base'], 0],
      'fill-extrusion-opacity': 0.96,
      'fill-extrusion-vertical-gradient': true,
    },
  })
  map.addLayer({
    id: 'project-buildings-line',
    type: 'line',
    source: 'project-buildings',
    minzoom: 10,
    filter: ['!', ['has', 'base']],
    paint: {
      'line-color': '#ffffff',
      'line-width': 1.2,
      'line-opacity': 0.55,
    },
  })
}

export const MapboxGlobe = forwardRef<MapboxGlobeHandle, MapboxGlobeProps>(function MapboxGlobe(
  { project, onUaeSelect, onProjectSelect, onStateChange },
  ref,
) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<mapboxgl.Map | null>(null)
  const projectMarkerRef = useRef<mapboxgl.Marker | null>(null)
  const actionsRef = useRef<{ focusUae: () => void; focusProject: () => void } | null>(null)
  const flightTokenRef = useRef(0)
  const callbacksRef = useRef({ onUaeSelect, onProjectSelect, onStateChange })

  useEffect(() => {
    callbacksRef.current = { onUaeSelect, onProjectSelect, onStateChange }
  }, [onUaeSelect, onProjectSelect, onStateChange])

  useImperativeHandle(
    ref,
    () => ({
      resetView() {
        flightTokenRef.current += 1
        mapRef.current?.flyTo({
          ...initialGlobeView,
          duration: 2400,
          essential: true,
          curve: 1.4,
        })
      },
      focusUae() {
        actionsRef.current?.focusUae()
      },
      focusProject() {
        actionsRef.current?.focusProject()
      },
    }),
    [],
  )

  useEffect(() => {
    if (!containerRef.current || !accessToken) return

    mapboxgl.accessToken = accessToken
    let cancelled = false
    let ready = false

    const map = new mapboxgl.Map({
      container: containerRef.current,
      style: 'mapbox://styles/mapbox/satellite-streets-v12',
      center: initialGlobeView.center,
      zoom: initialGlobeView.zoom,
      pitch: initialGlobeView.pitch,
      bearing: initialGlobeView.bearing,
      projection: 'globe',
      antialias: true,
      attributionControl: true,
      logoPosition: 'bottom-right',
      maxPitch: 75,
      minZoom: 1,
    })
    mapRef.current = map
    map.addControl(new mapboxgl.NavigationControl({ visualizePitch: true }), 'top-right')
    const focusProjectView: GlobeView = {
      ...projectFocusView,
      center: [project.coordinates[0], project.coordinates[1]],
    }

    const updateProjectVisibility = () => {
      const element = projectMarkerRef.current?.getElement()
      if (!element) return
      const visible = map.getZoom() >= 8.5
      element.style.display = visible ? 'flex' : 'none'
      element.style.pointerEvents = visible ? 'auto' : 'none'
    }

    const focusUae = () => {
      const token = flightTokenRef.current + 1
      flightTokenRef.current = token
      flyToProject(
        map,
        uaeFocusView,
        focusProjectView,
        () => cancelled || token !== flightTokenRef.current,
        () => {
          callbacksRef.current.onUaeSelect()
        },
      )
    }

    const focusProject = () => {
      flightTokenRef.current += 1
      map.flyTo({
        ...focusProjectView,
        duration: 3200,
        essential: true,
        curve: 1.5,
      })
    }

    actionsRef.current = { focusUae, focusProject }

    const handleProjectClick = () => {
      callbacksRef.current.onProjectSelect()
    }

    map.on('load', () => {
      if (cancelled) return

      try {
        map.setFog({
          color: '#0b1417',
          'high-color': '#1b3a4b',
          'horizon-blend': 0.18,
          'space-color': '#05070b',
          'star-intensity': 0.22,
        })
      } catch {
        // Fog is an enhancement; map interaction does not depend on it.
      }

      try {
        addCountryHighlight(map, uae)
        addProjectMassing(map, project)

        const flagElement = uaeFlagElement(focusUae)
        new mapboxgl.Marker({
          element: flagElement,
          anchor: 'bottom',
        })
          .setLngLat(uae.center)
          .addTo(map)
        flagElement.setAttribute('role', 'button')

        const projectElement = projectMarkerElement(project, handleProjectClick)
        projectMarkerRef.current = new mapboxgl.Marker({
          element: projectElement,
          anchor: 'bottom',
        })
          .setLngLat([project.coordinates[0], project.coordinates[1]])
          .addTo(map)
        projectElement.setAttribute('role', 'button')

        map.on('zoom', updateProjectVisibility)
        updateProjectVisibility()

        if (map.getLayer('country-fill')) {
          map.on('click', 'country-fill', () => {
            if (map.getZoom() < 6) focusUae()
          })
          map.on('mouseenter', 'country-fill', () => {
            map.getCanvas().style.cursor = 'pointer'
          })
          map.on('mouseleave', 'country-fill', () => {
            map.getCanvas().style.cursor = ''
          })
        }

        map.on('click', 'project-buildings-3d', (event) => {
          event.originalEvent.stopPropagation()
          handleProjectClick()
        })
        map.on('mouseenter', 'project-buildings-3d', () => {
          map.getCanvas().style.cursor = 'pointer'
        })
        map.on('mouseleave', 'project-buildings-3d', () => {
          map.getCanvas().style.cursor = ''
        })

        ready = true
        callbacksRef.current.onStateChange('ready')
      } catch {
        callbacksRef.current.onStateChange('error')
      }
    })

    map.on('error', () => {
      if (!ready) callbacksRef.current.onStateChange('error')
    })

    return () => {
      cancelled = true
      flightTokenRef.current += 1
      map.off('zoom', updateProjectVisibility)
      map.remove()
      mapRef.current = null
      projectMarkerRef.current = null
      actionsRef.current = null
    }
  }, [project])

  return <div ref={containerRef} className="globe-map absolute inset-0 h-full w-full" data-testid="mapbox-globe" />
})
