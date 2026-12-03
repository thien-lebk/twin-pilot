import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import mapboxgl from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'
import type { GlobeCountry, GlobeProject, GlobeView } from './discoveryData'
import { countryFocusViewFor, initialGlobeView, projectFocusViewFor, projectMassing } from './discoveryData'

export type GlobeMapState = 'loading' | 'ready' | 'error'

export type MapboxGlobeHandle = {
  resetView: () => void
  focusCountry: (countryId?: string) => void
  focusProject: (projectId?: string) => void
}

type MapboxGlobeProps = {
  countries: readonly GlobeCountry[]
  unassigned: readonly GlobeProject[]
  activeCountryId: string | null
  activeProjectId: string | null
  onCountrySelect: (country: GlobeCountry) => void
  onProjectSelect: (project: GlobeProject) => void
  onStateChange: (state: GlobeMapState) => void
}

// Country badges give way to project pins once the camera is close enough to
// separate neighbouring projects.
const PROJECT_MARKER_MIN_ZOOM = 5.5

const accessToken = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN?.trim()

export function hasMapboxToken(): boolean {
  return Boolean(accessToken)
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`)
}

/** Regional-indicator flag from an ISO 3166-1 alpha-2 code, with the code as fallback. */
function flagFor(isoCode: string): string {
  const code = isoCode.trim().toUpperCase()
  if (!/^[A-Z]{2}$/.test(code)) return escapeHtml(code)
  return code.replace(/[A-Z]/g, (letter) => String.fromCodePoint(127397 + letter.charCodeAt(0)))
}

function countryMarkerElement(country: GlobeCountry, active: boolean, onSelect: () => void): HTMLButtonElement {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = active ? 'globe-flag-marker is-active' : 'globe-flag-marker'
  button.dataset.countryId = country.id
  button.setAttribute('aria-label', `Explore ${country.name}`)
  const count = country.projects.length
  button.innerHTML = `
    <span class="globe-flag-marker__pulse" aria-hidden="true"></span>
    <span class="globe-flag-marker__flag" aria-hidden="true">${flagFor(country.isoCode)}</span>
    <span class="globe-flag-marker__copy">
      <span class="globe-flag-marker__label">${escapeHtml(country.name)}</span>
      <span class="globe-flag-marker__hint">${count === 1 ? '1 project' : `${count} projects`}</span>
    </span>
  `
  button.addEventListener('click', (event) => {
    event.stopPropagation()
    onSelect()
  })
  return button
}

function boundsForProjects(projects: readonly GlobeProject[]): mapboxgl.LngLatBounds | null {
  if (projects.length === 0) return null
  const bounds = new mapboxgl.LngLatBounds()
  for (const project of projects) bounds.extend([project.coordinates[0], project.coordinates[1]])
  return bounds
}

function projectMarkerElement(project: GlobeProject, active: boolean, onSelect: () => void): HTMLButtonElement {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = active ? 'project-3d-marker is-active' : 'project-3d-marker'
  button.dataset.projectId = project.id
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

function addCountryHighlight(map: mapboxgl.Map) {
  map.addSource('country-center', {
    type: 'geojson',
    data: {
      type: 'Feature',
      properties: {},
      geometry: { type: 'Point', coordinates: [0, 0] },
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
      filter: ['==', ['get', 'iso_3166_1'], ''],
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
      filter: ['==', ['get', 'iso_3166_1'], ''],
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

function setCountryHighlight(map: mapboxgl.Map, country: GlobeCountry | null) {
  try {
    const glow = map.getSource('country-center') as mapboxgl.GeoJSONSource | undefined
    glow?.setData({
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'Point',
        coordinates: country ? [country.coordinates[0], country.coordinates[1]] : [0, 0],
      },
    })
    const filter: mapboxgl.FilterSpecification = ['==', ['get', 'iso_3166_1'], country?.isoCode ?? '']
    if (map.getLayer('country-fill')) map.setFilter('country-fill', filter)
    if (map.getLayer('country-outline')) map.setFilter('country-outline', filter)
  } catch {
    // Highlighting is decorative.
  }
}

function removeProjectMassing(map: mapboxgl.Map) {
  for (const layer of ['project-buildings-line', 'project-buildings-3d']) {
    if (map.getLayer(layer)) map.removeLayer(layer)
  }
  if (map.getSource('project-buildings')) map.removeSource('project-buildings')
}

function addProjectMassing(map: mapboxgl.Map, project: GlobeProject) {
  removeProjectMassing(map)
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
  { countries, unassigned, activeCountryId, activeProjectId, onCountrySelect, onProjectSelect, onStateChange },
  ref,
) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<mapboxgl.Map | null>(null)
  const countryMarkersRef = useRef(new Map<string, mapboxgl.Marker>())
  const projectMarkersRef = useRef(new Map<string, mapboxgl.Marker>())
  const countriesRef = useRef(countries)
  const unassignedRef = useRef(unassigned)
  const projectCountryRef = useRef(new Map<string, string | null>())
  const updateVisibilityRef = useRef<(() => void) | null>(null)
  const activeCountryIdRef = useRef(activeCountryId)
  const activeProjectIdRef = useRef(activeProjectId)
  const actionsRef = useRef<{ focusCountry: (countryId?: string) => void; focusProject: (projectId?: string) => void } | null>(null)
  const flightTokenRef = useRef(0)
  const callbacksRef = useRef({ onCountrySelect, onProjectSelect, onStateChange })

  const projects = [
    ...countries.flatMap((country) => country.projects.map((project) => ({ project, countryId: country.id }))),
    ...unassigned.map((project) => ({ project, countryId: null })),
  ]

  countriesRef.current = countries
  unassignedRef.current = unassigned
  projectCountryRef.current = new Map(projects.map((entry) => [entry.project.id, entry.countryId]))
  activeCountryIdRef.current = activeCountryId
  activeProjectIdRef.current = activeProjectId

  useEffect(() => {
    callbacksRef.current = { onCountrySelect, onProjectSelect, onStateChange }
  }, [onCountrySelect, onProjectSelect, onStateChange])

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
      focusCountry(countryId?: string) {
        actionsRef.current?.focusCountry(countryId)
      },
      focusProject(projectId?: string) {
        actionsRef.current?.focusProject(projectId)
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

    const activeCountry = () =>
      countriesRef.current.find((country) => country.id === activeCountryIdRef.current) ?? null

    const projectViewFor = (projectId?: string): GlobeView => {
      const entry = countriesRef.current
        .flatMap((country) => country.projects)
        .find((item) => item.id === (projectId ?? activeProjectIdRef.current))
      return entry ? projectFocusViewFor(entry) : { ...initialGlobeView }
    }

    const updateVisibility = () => {
      const zoom = map.getZoom()
      const showCountries = zoom < PROJECT_MARKER_MIN_ZOOM
      const showProjects = zoom >= PROJECT_MARKER_MIN_ZOOM

      for (const [countryId, marker] of countryMarkersRef.current) {
        const element = marker.getElement()
        element.style.display = showCountries ? 'flex' : 'none'
        element.style.pointerEvents = showCountries ? 'auto' : 'none'
        element.classList.toggle('is-active', countryId === activeCountryIdRef.current)
      }

      for (const [projectId, marker] of projectMarkersRef.current) {
        const element = marker.getElement()
        const countryId = projectCountryRef.current.get(projectId) ?? null
        // Projects without a country belong to no group, so they stay reachable.
        const inScope = !countryId || countryId === activeCountryIdRef.current
        const visible = showProjects && inScope
        element.style.display = visible ? 'flex' : 'none'
        element.style.pointerEvents = visible ? 'auto' : 'none'
        element.classList.toggle('is-active', projectId === activeProjectIdRef.current)
      }
    }

    updateVisibilityRef.current = updateVisibility

    const focusCountry = (countryId?: string) => {
      flightTokenRef.current += 1
      const country =
        countriesRef.current.find((item) => item.id === countryId) ?? activeCountry() ?? countriesRef.current[0]
      if (!country) return

      if (country.projects.length === 1) {
        // A single project has zero-area bounds, so frame it directly.
        map.flyTo({ ...projectFocusViewFor(country.projects[0]), duration: 2800, essential: true, curve: 1.5 })
        return
      }

      const bounds = boundsForProjects(country.projects)
      if (bounds) {
        map.fitBounds(bounds, { padding: 160, maxZoom: 12.5, duration: 2600, essential: true })
      } else {
        map.flyTo({ ...countryFocusViewFor(country), duration: 2400, essential: true })
      }
    }

    const focusProject = (projectId?: string) => {
      flightTokenRef.current += 1
      map.flyTo({
        ...projectViewFor(projectId),
        duration: 3200,
        essential: true,
        curve: 1.5,
      })
    }

    actionsRef.current = { focusCountry, focusProject }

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
        addCountryHighlight(map)
        setCountryHighlight(map, activeCountry())

        for (const country of countriesRef.current) {
          const element = countryMarkerElement(country, country.id === activeCountryIdRef.current, () => {
            callbacksRef.current.onCountrySelect(country)
            focusCountry(country.id)
          })
          element.setAttribute('role', 'button')
          const marker = new mapboxgl.Marker({ element, anchor: 'bottom' })
            .setLngLat([country.coordinates[0], country.coordinates[1]])
            .addTo(map)
          countryMarkersRef.current.set(country.id, marker)
        }

        const allProjects = [
          ...countriesRef.current.flatMap((country) => country.projects),
          ...unassignedRef.current,
        ]

        for (const project of allProjects) {
          const element = projectMarkerElement(project, project.id === activeProjectIdRef.current, () => {
            callbacksRef.current.onProjectSelect(project)
          })
          element.setAttribute('role', 'button')
          const marker = new mapboxgl.Marker({ element, anchor: 'bottom' })
            .setLngLat([project.coordinates[0], project.coordinates[1]])
            .addTo(map)
          projectMarkersRef.current.set(project.id, marker)
        }

        const activeProject = countriesRef.current
          .flatMap((country) => country.projects)
          .find((project) => project.id === activeProjectIdRef.current)
        if (activeProject) addProjectMassing(map, activeProject)

        map.on('zoom', updateVisibility)
        updateVisibility()

        if (map.getLayer('country-fill')) {
          map.on('click', 'country-fill', () => {
            if (map.getZoom() < PROJECT_MARKER_MIN_ZOOM) focusCountry()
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
          const project = countriesRef.current
            .flatMap((country) => country.projects)
            .find((item) => item.id === activeProjectIdRef.current)
          if (project) callbacksRef.current.onProjectSelect(project)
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
      map.off('zoom', updateVisibility)
      map.remove()
      mapRef.current = null
      projectMarkersRef.current.clear()
      countryMarkersRef.current.clear()
      actionsRef.current = null
    }
    // The map is rebuilt when the country/project catalogue changes, not when
    // the user selects a different pin.
  }, [countries, unassigned])

  // Selecting a country or project only moves the highlight, the boundary
  // filter and the 3D massing; the map instance stays untouched.
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    for (const [countryId, marker] of countryMarkersRef.current) {
      marker.getElement().classList.toggle('is-active', countryId === activeCountryId)
    }
    for (const [projectId, marker] of projectMarkersRef.current) {
      marker.getElement().classList.toggle('is-active', projectId === activeProjectId)
    }

    updateVisibilityRef.current?.()

    const country = countries.find((item) => item.id === activeCountryId) ?? null
    let project = countries.flatMap((item) => item.projects).find((item) => item.id === activeProjectId)
    if (!project && country) project = country.projects[0]
    if (!project) project = unassigned.find((item) => item.id === activeProjectId)

    if (!map.isStyleLoaded()) return

    setCountryHighlight(map, country)
    try {
      if (project) addProjectMassing(map, project)
      else removeProjectMassing(map)
    } catch {
      // The massing decoration is optional; the pins still work without it.
    }
  }, [activeCountryId, activeProjectId, countries, unassigned])

  return <div ref={containerRef} className="globe-map absolute inset-0 h-full w-full" data-testid="mapbox-globe" />
})
