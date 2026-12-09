import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Logo } from '../../components/layout/Logo'
import { ChevronLeft, ChevronRight, MapIcon, Spinner } from '../../components/ui/Icons'
import { LoadingScreen } from '../../components/ui/Feedback'
import { loadGlobe, type GlobeData } from '../../lib/globeData'
import { useAsyncData } from '../../lib/useAsyncData'
import { cn } from '../../lib/cn'
import { MapboxGlobe, hasMapboxToken, type GlobeMapState, type MapboxGlobeHandle } from './MapboxGlobe'
import { ProjectPopup } from './ProjectPopup'
import type { GlobeCountry, GlobeProject } from '../../data/types'
import { makersDistrict, uaeWithProjects } from './discoveryData'

function crumbClass(active: boolean): string {
  return cn(
    'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[0.56rem] font-semibold uppercase tracking-[0.14em] transition-colors disabled:cursor-not-allowed disabled:opacity-40',
    active ? 'bg-white/10 text-white' : 'text-bone-300 hover:bg-white/5 hover:text-white',
  )
}

function GlobeFallback({ reason, project }: { reason: 'token' | 'error'; project: GlobeProject | null }) {
  return (
    <section
      data-testid="globe-fallback"
      className="absolute inset-0 z-20 grid place-items-center overflow-hidden bg-ink-950 px-6 py-24"
    >
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[42rem] w-[42rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-brand-400/15 bg-[radial-gradient(circle,rgba(164,40,42,0.16)_0%,rgba(8,11,16,0)_68%)] blur-2xl" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[26rem] w-[26rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/8" />
      <div className="relative max-w-lg text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-white/15 bg-white/5 text-bone-100">
          <MapIcon className="h-6 w-6" />
        </span>
        <p className="eyebrow mt-7">Project discovery</p>
        <h1 className="mt-3 text-4xl font-medium tracking-[-0.045em] text-white sm:text-5xl">
          {project ? `${project.name}, ${project.city}` : 'Project discovery'}
        </h1>
        <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-bone-300">
          {reason === 'token'
            ? 'The interactive globe needs a Mapbox access token. Add VITE_MAPBOX_ACCESS_TOKEN to your local environment and restart the app.'
            : 'The globe could not load. Check the Mapbox token, network access or the configured style, then refresh the page.'}
        </p>
        {reason === 'token' ? (
          <code className="mt-4 inline-block rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-[0.68rem] text-bone-200">
            VITE_MAPBOX_ACCESS_TOKEN=your_public_token
          </code>
        ) : null}
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          {project ? (
            <Link
              to={project.route}
              className="inline-flex h-11 items-center justify-center rounded-full bg-brand-500 px-6 text-sm font-medium text-white transition-colors hover:bg-brand-400"
            >
              Open {project.name} project
            </Link>
          ) : null}
          <a
            href="https://account.mapbox.com/access-tokens/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-11 items-center justify-center rounded-full border border-white/20 px-6 text-sm font-medium text-bone-100 transition-colors hover:border-white/40 hover:text-white"
          >
            Get a Mapbox token
          </a>
        </div>
      </div>
    </section>
  )
}

export function GlobeLandingPage() {
  const hasToken = hasMapboxToken()
  const [searchParams] = useSearchParams()
  const countryParam = searchParams.get('country')
  const [mapState, setMapState] = useState<GlobeMapState>(hasToken ? 'loading' : 'error')
  const [activeCountryId, setActiveCountryId] = useState<string | null>(null)
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null)
  const [projectOpen, setProjectOpen] = useState(false)
  const globeRef = useRef<MapboxGlobeHandle>(null)
  const globeState = useAsyncData(loadGlobe)

  const data = useMemo<GlobeData>(
    () => globeState.data ?? { countries: [uaeWithProjects], unassigned: [makersDistrict] },
    [globeState.data],
  )
  const { countries, unassigned } = data
  const activeCountry = countries.find((item) => item.id === activeCountryId) ?? null
  const projects = activeCountry ? activeCountry.projects : unassigned
  const project = projects.find((item) => item.id === activeProjectId) ?? projects[0] ?? null

  // `/abu-dhabi?country=uae` is the city entry point from the project breadcrumb;
  // preselect that country once so the globe opens on the right market.
  const appliedCountryParam = useRef(false)
  useEffect(() => {
    if (appliedCountryParam.current || !countryParam) return
    const match = countries.find((country) => country.id === countryParam || country.slug === countryParam)
    if (!match) return
    appliedCountryParam.current = true
    setActiveCountryId(match.id)
    setActiveProjectId(match.projects[0]?.id ?? null)
  }, [countries, countryParam])

  useEffect(() => {
    document.title = 'IMKAN — Project discovery'
  }, [])

  useEffect(() => {
    if (!projectOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setProjectOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [projectOpen])

  const handleCountrySelect = useCallback((country: GlobeCountry) => {
    setProjectOpen(false)
    setActiveCountryId(country.id)
    setActiveProjectId(country.projects[0]?.id ?? null)
  }, [])

  const handleProjectSelect = useCallback((selected: GlobeProject) => {
    setActiveProjectId(selected.id)
    setProjectOpen(true)
  }, [])

  const handleFocusCountry = useCallback(() => {
    setProjectOpen(false)
    globeRef.current?.focusCountry(activeCountryId ?? undefined)
  }, [activeCountryId])

  const handleFocusProject = useCallback(() => {
    setProjectOpen(true)
    if (project) globeRef.current?.focusProject(project.id)
  }, [project])

  const handleSelectFromList = useCallback((selected: GlobeProject) => {
    setActiveProjectId(selected.id)
    setProjectOpen(true)
    globeRef.current?.focusProject(selected.id)
  }, [])

  const handleSelectCountryFromList = useCallback((country: GlobeCountry) => {
    handleCountrySelect(country)
    globeRef.current?.focusCountry(country.id)
  }, [handleCountrySelect])

  const handleReset = useCallback(() => {
    setProjectOpen(false)
    setActiveCountryId(null)
    setActiveProjectId(null)
    globeRef.current?.resetView()
  }, [])

  const handleStateChange = useCallback((state: GlobeMapState) => setMapState(state), [])

  if (hasToken && globeState.loading) return <LoadingScreen label="Loading project discovery" />

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden bg-ink-950">
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 h-44 bg-gradient-to-b from-ink-950/85 via-ink-950/30 to-transparent" />

      {hasToken ? (
        <MapboxGlobe
          ref={globeRef}
          countries={countries}
          unassigned={unassigned}
          activeCountryId={activeCountryId}
          activeProjectId={project?.id ?? null}
          onCountrySelect={handleCountrySelect}
          onProjectSelect={handleProjectSelect}
          onStateChange={handleStateChange}
        />
      ) : null}

      {!hasToken ? <GlobeFallback reason="token" project={project} /> : null}
      {hasToken && mapState === 'error' ? <GlobeFallback reason="error" project={project} /> : null}

      {hasToken && mapState === 'loading' ? (
        <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center bg-ink-950/20">
          <div className="flex items-center gap-3 rounded-full border border-white/15 bg-ink-950/70 px-4 py-2.5 backdrop-blur-md">
            <Spinner className="h-4 w-4 animate-spin text-brand-400" />
            <span className="text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-bone-200">
              Loading globe
            </span>
          </div>
        </div>
      ) : null}

      <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between sm:p-8">
        <div className="pointer-events-auto">
          <Logo />
        </div>
        {hasToken && mapState !== 'error' ? (
          <nav
            aria-label="Breadcrumb"
            data-testid="globe-breadcrumb"
            className="pointer-events-auto flex max-w-full items-center gap-0.5 self-start overflow-x-auto rounded-full border border-white/15 bg-ink-950/55 p-1 backdrop-blur-md sm:self-auto"
          >
            <button
              type="button"
              onClick={handleReset}
              aria-current={!activeCountry && !projectOpen ? 'page' : undefined}
              className={crumbClass(!activeCountry && !projectOpen)}
            >
              <ChevronLeft className="h-3 w-3" />
              Global projects
            </button>
            {activeCountry ? (
              <>
                <ChevronRight className="h-3 w-3 shrink-0 text-white/25" />
                <button
                  type="button"
                  onClick={handleFocusCountry}
                  disabled={mapState !== 'ready'}
                  aria-current={activeCountry && !projectOpen ? 'page' : undefined}
                  className={crumbClass(Boolean(activeCountry) && !projectOpen)}
                >
                  {activeCountry.name}
                </button>
              </>
            ) : null}
            {activeCountry && project ? (
              <>
                <ChevronRight className="h-3 w-3 shrink-0 text-white/25" />
                <button
                  type="button"
                  onClick={handleFocusProject}
                  disabled={mapState !== 'ready'}
                  aria-current={projectOpen ? 'page' : undefined}
                  className={crumbClass(projectOpen)}
                >
                  {project.name}
                </button>
              </>
            ) : null}
          </nav>
        ) : null}
      </header>

      {mapState === 'ready' && !activeCountry && countries.length > 0 && !projectOpen ? (
        <div
          data-testid="globe-country-list"
          className="pointer-events-auto absolute inset-x-0 bottom-6 z-20 flex justify-center px-4 sm:px-6"
        >
          <div className="flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-white/15 bg-ink-950/70 p-1 backdrop-blur-md">
            {countries.map((country) => (
              <button
                key={country.id}
                type="button"
                onClick={() => handleSelectCountryFromList(country)}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[0.56rem] font-semibold uppercase tracking-[0.14em] text-bone-300 transition-colors hover:bg-white/5 hover:text-white"
              >
                {country.name}
                <span className="text-bone-500">
                  {country.projects.length === 1 ? '1 project' : `${country.projects.length} projects`}
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {mapState === 'ready' && projects.length > 1 && !projectOpen ? (
        <div
          data-testid="globe-project-list"
          className="pointer-events-auto absolute inset-x-0 bottom-6 z-20 flex justify-center px-4 sm:px-6"
        >
          <div className="flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-white/15 bg-ink-950/70 p-1 backdrop-blur-md">
            {projects.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectFromList(item)}
                aria-current={item.id === project?.id ? 'true' : undefined}
                className={cn(
                  'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[0.56rem] font-semibold uppercase tracking-[0.14em] transition-colors',
                  item.id === project?.id ? 'bg-white/10 text-white' : 'text-bone-300 hover:bg-white/5 hover:text-white',
                )}
              >
                {item.name}
                <span className="text-bone-500">{item.city}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {mapState === 'ready' && activeCountry && projects.length <= 1 && !projectOpen ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-6 z-20 flex justify-center px-6">
          <div className="rounded-full border border-white/15 bg-ink-950/55 px-4 py-2 text-center text-[0.6rem] font-semibold uppercase tracking-[0.18em] text-bone-200 backdrop-blur-md">
            {project ? `Select the ${project.name} marker` : `No published projects in ${activeCountry.name}`}
          </div>
        </div>
      ) : null}

      {mapState === 'ready' && !activeCountry && countries.length === 0 && !projectOpen ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-6 z-20 flex justify-center px-6">
          <div className="rounded-full border border-white/15 bg-ink-950/55 px-4 py-2 text-center text-[0.6rem] font-semibold uppercase tracking-[0.18em] text-bone-200 backdrop-blur-md">
            Select a country to explore its projects
          </div>
        </div>
      ) : null}

      {projectOpen && project ? <ProjectPopup project={project} onClose={() => setProjectOpen(false)} /> : null}
    </main>
  )
}
