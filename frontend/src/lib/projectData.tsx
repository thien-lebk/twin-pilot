import { createContext, useCallback, useContext } from 'react'
import { Link, Outlet, useParams } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { ErrorState, LoadingScreen } from '../components/ui/Feedback'
import { masterplan as fixtureMasterplan, project as fixtureProject, viewFilters } from '../data/project'
import { amenities as fixtureAmenities, getAmenity, getScene } from '../data/scenes'
import { towers as fixtureTowers } from '../data/towers'
import type { ProjectBundle, Scene, Unit } from '../data/types'
import { getUnit } from '../data/unit'
import { dataSource } from './dataSource'
import { fetchAmenityScene, fetchProjectBundle, fetchUnit, fetchUnitTour } from './api'
import { PROJECT_SLUG, projectHref } from './projectRoutes'
import { useAsyncData } from './useAsyncData'

const ProjectDataContext = createContext<ProjectBundle | null>(null)

export function useProjectBundle(): ProjectBundle {
  const value = useContext(ProjectDataContext)
  if (!value) throw new Error('useProjectBundle must be used inside ProjectDataLayout')
  return value
}

/** Href builder bound to the project in the current URL. */
export function useProjectHref(): (options?: { tower?: string | null; lang?: string | null }) => string {
  const { projectSlug = PROJECT_SLUG } = useParams()
  return useCallback(
    (options?: { tower?: string | null; lang?: string | null }) => projectHref({ ...options, slug: projectSlug }),
    [projectSlug],
  )
}
async function loadProjectBundle(slug: string, signal: AbortSignal): Promise<ProjectBundle> {
  if (dataSource === 'api') return fetchProjectBundle(slug, signal)

  return {
    project: fixtureProject,
    masterplan: fixtureMasterplan,
    towers: fixtureTowers,
    amenities: fixtureAmenities,
    filters: viewFilters,
  }
}

export async function loadUnit(unitId: string | undefined, signal: AbortSignal): Promise<Unit | null> {
  if (!unitId) return null
  if (dataSource === 'api') return fetchUnit(unitId, signal)
  return getUnit(unitId) ?? null
}

export async function loadUnitTour(
  unitId: string | undefined,
  signal: AbortSignal,
): Promise<{ unit: Unit; scenes: Scene[] } | null> {
  if (!unitId) return null
  if (dataSource === 'api') return fetchUnitTour(unitId, signal)

  const unit = getUnit(unitId)
  if (!unit) return null
  const scenes = unit.scenes.flatMap((id) => {
    const scene = getScene(id)
    return scene ? [scene] : []
  })
  return { unit, scenes }
}

export async function loadAmenityScene(amenityId: string | undefined, signal: AbortSignal): Promise<Scene | null> {
  if (!amenityId) return null
  if (dataSource === 'api') return fetchAmenityScene(amenityId, signal)
  return getScene(getAmenity(amenityId)?.sceneId) ?? null
}

export function ProjectDataLayout() {
  const { projectSlug = PROJECT_SLUG } = useParams()
  const { data, loading, error, reload } = useAsyncData(
    (signal) => loadProjectBundle(projectSlug, signal),
    [projectSlug],
  )

  if (loading) return <LoadingScreen label="Loading project" />

  if (error || !data) {
    return (
      <main className="min-h-[100dvh] bg-ink-950">
        <ErrorState
          title="Project content unavailable"
          message={
            dataSource === 'api'
              ? `The API request failed${error ? `: ${error.message}.` : '.'} Check that the backend is running and VITE_API_URL is correct.`
              : 'The project fixture could not be loaded.'
          }
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={reload}>Try again</Button>
              <Link
                to="/"
                className="inline-flex h-10 items-center justify-center rounded-full border border-white/15 px-5 text-sm text-white transition-colors hover:border-white/35"
              >
                Back to globe
              </Link>
            </div>
          }
        />
      </main>
    )
  }

  return (
    <ProjectDataContext.Provider value={data}>
      <Outlet />
    </ProjectDataContext.Provider>
  )
}

