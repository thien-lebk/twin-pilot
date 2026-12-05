import { createContext, useCallback, useContext } from 'react'
import { Link, Outlet, useParams } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { ErrorState, LoadingScreen } from '../components/ui/Feedback'
import {
  masterplan as fixtureMasterplan,
  project as fixtureProject,
  transitionClips as fixtureTransitionClips,
  viewFilters,
} from '../data/project'
import { amenities as fixtureAmenities, getAmenity, getScene } from '../data/scenes'
import { towers as fixtureTowers } from '../data/towers'
import type { ProjectBundle, Scene, Unit } from '../data/types'
import { getUnit, units } from '../data/unit'
import { dataSource } from './dataSource'
import {
  ApiError,
  fetchAmenityScene,
  fetchProjectBundle,
  fetchTowerProjectSlug,
  fetchTowerUnits,
  fetchUnit,
  fetchUnitProjectSlug,
  fetchUnitTour,
} from './api'
import { PROJECT_SLUG, projectHref } from './projectRoutes'
import { useAsyncData } from './useAsyncData'

const ProjectDataContext = createContext<ProjectBundle | null>(null)

export function useProjectBundle(): ProjectBundle {
  const value = useContext(ProjectDataContext)
  if (!value) throw new Error('useProjectBundle must be used inside ProjectDataLayout')
  return value
}

/**
 * Href builder bound to the project being shown. Flat routes (/towers/:id,
 * /units/:id) have no project slug in the URL, so the loaded bundle wins.
 */
export function useProjectHref(): (options?: { tower?: string | null; lang?: string | null }) => string {
  const bundle = useContext(ProjectDataContext)
  const { projectSlug } = useParams()
  const slug = bundle?.project.slug ?? projectSlug ?? PROJECT_SLUG
  return useCallback(
    (options?: { tower?: string | null; lang?: string | null }) => projectHref({ ...options, slug }),
    [slug],
  )
}
async function loadProjectBundle(slug: string, signal: AbortSignal): Promise<ProjectBundle> {
  if (dataSource === 'api') return fetchProjectBundle(slug, signal)

  return {
    project: fixtureProject,
    masterplan: fixtureMasterplan,
    towers: fixtureTowers,
    amenities: fixtureAmenities,
    transitionClips: fixtureTransitionClips,
    filters: viewFilters,
  }
}

export async function loadUnit(unitId: string | undefined, signal: AbortSignal): Promise<Unit | null> {
  if (!unitId) return null
  if (dataSource === 'api') return fetchUnit(unitId, signal)
  return getUnit(unitId) ?? null
}

/** Every published unit of a tower, ordered by floor then code. */
export async function loadTowerUnits(towerId: string | undefined, signal: AbortSignal): Promise<Unit[]> {
  if (!towerId) return []
  if (dataSource === 'api') return fetchTowerUnits(towerId, signal)
  return units.filter((unit) => unit.towerId === towerId)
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

/**
 * The master plan route carries the project slug; the tower, amenity and unit
 * routes do not, so the owning project is read from the record itself.
 */
async function resolveProjectSlug(
  projectSlug: string | undefined,
  towerId: string | undefined,
  unitId: string | undefined,
  signal: AbortSignal,
): Promise<string> {
  if (projectSlug) return projectSlug
  if (dataSource !== 'api') return PROJECT_SLUG

  try {
    if (towerId) return await fetchTowerProjectSlug(towerId, signal)
    if (unitId) return await fetchUnitProjectSlug(unitId, signal)
  } catch (error) {
    // An unknown id should reach the page's own "not found" state, not replace
    // the whole project with an API error.
    if (error instanceof ApiError && error.status === 404) return PROJECT_SLUG
    throw error
  }
  return PROJECT_SLUG
}

export function ProjectDataLayout() {
  const { projectSlug, towerId, unitId } = useParams()
  const { data, loading, error, reload } = useAsyncData(
    async (signal) => {
      const slug = await resolveProjectSlug(projectSlug, towerId, unitId, signal)
      return loadProjectBundle(slug, signal)
    },
    [projectSlug, towerId, unitId],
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

