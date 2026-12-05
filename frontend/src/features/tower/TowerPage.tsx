import { useEffect, useMemo } from 'react'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { TopNav } from '../../components/layout/TopNav'
import { useTransition } from '../../components/transitions/TransitionProvider'
import { ErrorState, LoadingScreen } from '../../components/ui/Feedback'
import { Button } from '../../components/ui/Button'
import { loadTowerUnits, useProjectBundle, useProjectHref } from '../../lib/projectData'
import { findTransitionClip } from '../../lib/transitionClips'
import { preloadImage } from '../../lib/preload'
import { useAsyncData } from '../../lib/useAsyncData'
import { langFrom, withLang } from '../../lib/projectRoutes'
import { TowerInfoPanel } from './TowerInfoPanel'
import type { Amenity, Unit } from '../../data/types'

export function TowerPage() {
  const { towerId } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { play, preload } = useTransition()
  const { project, towers, amenities, transitionClips } = useProjectBundle()
  const projectHref = useProjectHref()
  const tower = towers.find((item) => item.id === towerId)
  const lang = langFrom(searchParams)
  // Tower-specific amenities first, then the project-wide ones.
  const resolvedTowerId = tower?.id
  const towerAmenities = useMemo(
    () =>
      amenities
        .filter((item) => item.category === 'exterior' && (!item.towerId || item.towerId === resolvedTowerId))
        .sort((a, b) => Number(Boolean(b.towerId)) - Number(Boolean(a.towerId))),
    [amenities, resolvedTowerId],
  )
  const unitState = useAsyncData((signal) => loadTowerUnits(tower?.id, signal), [tower?.id])

  useEffect(() => {
    if (!tower) return
    document.title = `${tower.name} — ${project.name} | IMKAN`
    document.documentElement.lang = lang
    preloadImage('/media/panoramas/pool-2048.webp')
    preloadImage(
      findTransitionClip(transitionClips, 'tower', 'masterplan', { towerId: tower.id })?.poster ??
        '/media/posters/master-to-tower-reverse.webp',
    )
    if (tower.unitIds.length > 0) preloadImage('/media/panoramas/2bhk-01-1024.webp')
    // Fetch the amenity clips while the visitor reads the panel: a cold 5 MB
    // download at click time is what made the transition look inconsistent.
    for (const amenity of towerAmenities.slice(0, 2)) {
      const clip = findTransitionClip(transitionClips, 'tower', 'amenity', {
        amenityId: amenity.id,
        towerId: tower.id,
      })
      if (clip) preload({ base: clip.videoBase, poster: clip.poster, destination: '', label: clip.label })
    }
  }, [lang, preload, project.name, tower, towerAmenities, transitionClips])

  if (!tower) {
    return (
      <main className="min-h-[100dvh] bg-ink-950">
        <ErrorState
          title="Tower not found"
          message="This tower is not part of the project content."
          action={
            <Button onClick={() => navigate(projectHref({ lang }))} variant="secondary">
              Return to the master plan
            </Button>
          }
        />
      </main>
    )
  }

  if (tower.unitIds.length > 0 && unitState.loading) return <LoadingScreen label="Loading residences" />

  if (tower.unitIds.length > 0 && unitState.error) {
    return (
      <main className="min-h-[100dvh] bg-ink-950">
        <ErrorState
          title="Residence unavailable"
          message="The tower loaded, but its residence could not be fetched from the API."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={unitState.reload}>Try again</Button>
              <Button onClick={() => navigate(projectHref({ lang }))} variant="secondary">
                Return to the master plan
              </Button>
            </div>
          }
        />
      </main>
    )
  }

  if (tower.websiteUrl) {
    return <Navigate to={projectHref({ tower: tower.id, lang })} replace />
  }

  const units = unitState.data ?? []
  const defaultHero = '/media/towers/tower-view-3840.webp'
  const heroImage = tower.heroImage || defaultHero
  const heroSrc = heroImage === defaultHero ? '/media/towers/tower-view-1920.webp' : heroImage
  const heroSrcSet =
    heroImage === defaultHero
      ? '/media/towers/tower-view-1920.webp 1920w, /media/towers/tower-view-3840.webp 3840w'
      : undefined

  const handleMasterPlan = () => {
    // Same rule as the entry film: this tower's clip first, then the one that
    // covers every tower, then the bundled reverse film.
    const clip = findTransitionClip(transitionClips, 'tower', 'masterplan', { towerId: tower.id })
    play({
      base: clip?.videoBase ?? '/media/transitions/master-to-tower-reverse',
      poster: clip?.poster ?? '/media/posters/master-to-tower-reverse.webp',
      destination: projectHref({ tower: tower.id, lang }),
      label: clip?.label || 'Back to the master plan',
      caption: clip?.caption ?? 'Tower view to master plan',
      brand: project.name,
    })
  }

  const handleAmenity = (amenity: Amenity) => {
    const destination = withLang(`/towers/${tower.id}/amenities/${amenity.id}`, lang)
    // The clip is content: add one in the CMS and this journey starts animating.
    const clip = findTransitionClip(transitionClips, 'tower', 'amenity', {
      amenityId: amenity.id,
      towerId: tower.id,
    })
    if (!clip) {
      navigate(destination)
      return
    }
    play({
      base: clip.videoBase,
      poster: clip.poster,
      destination,
      label: clip.label || amenity.name,
      caption: clip.caption,
      brand: project.name,
    })
  }

  const handleUnit = (unit: Unit) => {
    const sceneId = unit.scenes.includes(unit.firstSceneId) ? unit.firstSceneId : unit.scenes[0]
    // The plain unit route falls back to `firstSceneId`, and shows a "no tour
    // yet" message when the residence has no scenes at all.
    const path = sceneId ? `/units/${unit.id}/tour/${sceneId}` : `/units/${unit.id}`
    navigate(withLang(path, lang))
  }

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden bg-ink-950">
      <div className="absolute inset-0">
        <img
          src={heroSrc}
          srcSet={heroSrcSet}
          sizes="100vw"
          alt={`${tower.name} exterior view`}
          className="media-cover"
          fetchPriority="high"
        />
      </div>

      <TopNav
        crumbs={[{ label: project.name, onClick: handleMasterPlan }, { label: tower.name }]}
        masterPlanHref={projectHref({ tower: tower.id, lang })}
        onMasterPlanClick={handleMasterPlan}
      />

      <TowerInfoPanel
        project={project}
        tower={tower}
        units={units}
        amenities={towerAmenities}
        onBack={handleMasterPlan}
        onAmenity={handleAmenity}
        onUnit={handleUnit}
      />

      <div className="pointer-events-none absolute right-6 top-28 z-20 hidden text-right lg:block">
        <p className="text-[0.58rem] font-semibold uppercase tracking-[0.22em] text-bone-300/80">Exterior view</p>
        <p className="mt-1 text-[0.62rem] text-bone-500">Select an amenity to continue</p>
      </div>
    </main>
  )
}
