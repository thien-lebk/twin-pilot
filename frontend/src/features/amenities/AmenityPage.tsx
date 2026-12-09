import { useEffect } from 'react'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { TopNav } from '../../components/layout/TopNav'
import { useTransition } from '../../components/transitions/TransitionProvider'
import { ErrorState, LoadingScreen } from '../../components/ui/Feedback'
import { Button } from '../../components/ui/Button'
import { loadAmenityScene, useProjectBundle, useProjectHref } from '../../lib/projectData'
import { isVideoBase, journeyPoster, journeyText, resolveJourneyClip } from '../../lib/transitionClips'
import { preloadImage } from '../../lib/preload'
import { useAsyncData } from '../../lib/useAsyncData'
import { amenityHref, langFrom, portfolioHref, withLang } from '../../lib/projectRoutes'
import { PanoramaViewer } from '../tour/PanoramaViewer'
import { AmenitySidebar } from './AmenitySidebar'

export function AmenityPage() {
  const { towerId, amenityId } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { play, preload } = useTransition()
  const { project, towers, amenities, transitionClips } = useProjectBundle()
  const projectHref = useProjectHref()
  const lang = langFrom(searchParams)
  const tower = towerId ? towers.find((item) => item.id === towerId) : undefined
  const record = amenities.find((item) => item.id === amenityId)
  // A tower-specific amenity only belongs to that tower; a project amenity
  // (towerId empty) belongs to the project and renders without a tower.
  const amenity = record && (!record.towerId || record.towerId === towerId) ? record : undefined
  const misplacedTowerId = !towerId && record?.towerId ? record.towerId : null
  const towerAmenities = amenities.filter((item) =>
    tower ? !item.towerId || item.towerId === tower.id : !item.towerId,
  )
  const sceneState = useAsyncData((signal) => loadAmenityScene(amenity?.id, signal), [amenity?.id])
  const scene = sceneState.data
  const canTour = Boolean(tower && tower.unitIds.length > 0)
  const visibleAmenities = canTour ? towerAmenities : towerAmenities.filter((item) => item.category === 'exterior')

  useEffect(() => {
    if (!amenity) return
    document.title = `${amenity.name} — ${tower?.name ?? project.name} | IMKAN`
    document.documentElement.lang = lang
    towerAmenities.forEach((item) => preloadImage(item.thumbnail))
  }, [amenity, lang, project.name, tower, towerAmenities])

  useEffect(() => {
    // Warm the clip that leaves this 360°: a cold 5 MB download at click time is
    // what made the cover sit blank before the film started.
    if (!amenity) return
    const journey = resolveJourneyClip(transitionClips, 'amenity', 'masterplan', {
      amenityId: amenity.id,
      towerId: tower?.id ?? null,
    })
    if (journey && isVideoBase(journey.clip.videoBase)) {
      preload(
        {
          base: journey.clip.videoBase,
          poster: journeyPoster(journey),
          destination: '',
          label: journey.clip.label,
          sequence: journey.clip.frames,
          reverse: journey.reverse,
        },
        { full: true },
      )
    }
  }, [amenity, preload, tower?.id, transitionClips])

  useEffect(() => {
    if (!tower || !amenity || amenity.category !== 'interior' || !canTour) return
    const unitId = tower.unitIds[0]
    if (unitId) navigate(withLang(`/units/${unitId}`, lang), { replace: true })
  }, [amenity, canTour, lang, navigate, tower])

  // A tower-bound amenity asked for without its tower belongs under that tower.
  if (misplacedTowerId && record) {
    return (
      <Navigate
        to={amenityHref({ slug: project.slug, towerId: misplacedTowerId, amenityId: record.id, lang })}
        replace
      />
    )
  }

  if (!amenity || (towerId && !tower)) {
    return (
      <main className="min-h-[100dvh] bg-ink-950">
        <ErrorState
          title="Amenity not found"
          message="This scene is not part of the project content."
          action={
            <Button variant="secondary" onClick={() => navigate(projectHref({ lang }))}>
              Return to the master plan
            </Button>
          }
        />
      </main>
    )
  }

  if (sceneState.loading) return <LoadingScreen label="Loading 360°" />

  if (sceneState.error || !scene) {
    return (
      <main className="min-h-[100dvh] bg-ink-950">
        <ErrorState
          title="Scene unavailable"
          message="The amenity scene could not be loaded from the API."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={sceneState.reload}>Try again</Button>
              <Button variant="secondary" onClick={() => navigate(projectHref({ lang }))}>
                Return to the master plan
              </Button>
            </div>
          }
        />
      </main>
    )
  }

  const handleAmenity = (nextId: string) => {
    if (nextId === '2bhk-tour') {
      const unitId = tower?.unitIds[0]
      if (unitId) navigate(withLang(`/units/${unitId}`, lang))
      return
    }
    // Stay in the context the visitor arrived with: a tower page keeps the tower,
    // the master plan keeps the project.
    const next = amenities.find((item) => item.id === nextId)
    navigate(
      amenityHref({
        slug: project.slug,
        towerId: tower?.id ?? next?.towerId ?? null,
        amenityId: nextId,
        lang,
      }),
    )
  }

  const handleScene = (nextSceneId: string) => {
    const nextAmenity = towerAmenities.find((item) => item.sceneId === nextSceneId)
    if (nextAmenity) handleAmenity(nextAmenity.id)
  }

  // Leaving an amenity plays its return clip — or the clip that entered it, run
  // backwards — when the CMS has one; otherwise the journey simply navigates.
  const leaveTo = (to: 'tower' | 'masterplan') => {
    const destination =
      to === 'tower' && tower
        ? withLang(`/towers/${tower.id}`, lang)
        : projectHref({ tower: tower?.id ?? null, lang })
    const journey = resolveJourneyClip(transitionClips, 'amenity', to, {
      amenityId: amenity.id,
      towerId: tower?.id ?? null,
    })
    if (!journey) {
      navigate(destination)
      return
    }
    const text = journeyText(journey, {
      label: to === 'tower' ? 'Back to the tower' : 'Back to the master plan',
      caption: 'Amenity view to project view',
    })
    play({
      base: journey.clip.videoBase,
      poster: journeyPoster(journey),
      sequence: journey.clip.frames,
      reverse: journey.reverse,
      destination,
      label: text.label,
      caption: text.caption,
      brand: project.name,
    })
  }

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden bg-ink-950">
      <TopNav
        crumbs={[
          { label: 'Projects Portfolio', to: portfolioHref(lang) },
          { label: project.district, onClick: () => leaveTo('masterplan') },
          ...(tower ? [{ label: tower.name, onClick: () => leaveTo('tower') }] : []),
          { label: amenity.name },
        ]}
      />

      <PanoramaViewer scene={scene} onNavigate={handleScene} controlsClassName="bottom-28 lg:bottom-6" />

      <AmenitySidebar
        backLabel={tower ? 'Tower' : 'Master plan'}
        backHref={tower ? withLang(`/towers/${tower.id}`, lang) : projectHref({ lang })}
        onBack={() => leaveTo(tower ? 'tower' : 'masterplan')}
        currentId={amenity.id}
        amenities={visibleAmenities}
        canTour={canTour}
        onSelect={(next) => handleAmenity(next.id)}
      />

      <div className="pointer-events-none absolute right-6 top-28 z-20 hidden text-right lg:block xl:right-10">
        <p className="text-[0.56rem] font-semibold uppercase tracking-[0.22em] text-bone-300/80">Exterior · 360°</p>
        <p className="mt-1 text-[0.62rem] text-bone-500">Drag to look around</p>
      </div>

      <div className="pointer-events-none absolute bottom-6 left-6 z-20 hidden max-w-md lg:block xl:left-10">
        <div className="pointer-events-auto rounded-2xl border border-white/12 bg-ink-950/45 px-5 py-4 backdrop-blur-xl">
          <p className="eyebrow text-brand-400">Now viewing</p>
          <h2 className="mt-1 text-lg font-medium tracking-tight text-white">{amenity.name}</h2>
          <p className="mt-1 text-xs leading-5 text-bone-300">{amenity.description}</p>
        </div>
      </div>
    </main>
  )
}
