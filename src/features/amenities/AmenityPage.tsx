import { useEffect } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { TopNav } from '../../components/layout/TopNav'
import { ErrorState } from '../../components/ui/Feedback'
import { Button } from '../../components/ui/Button'
import { project } from '../../data/project'
import { amenities, getAmenity, getScene } from '../../data/scenes'
import { getTower } from '../../data/towers'
import { unit2br } from '../../data/unit'
import { preloadImage } from '../../lib/preload'
import { langFrom, projectHref, withLang } from '../../lib/projectRoutes'
import { PanoramaViewer } from '../tour/PanoramaViewer'
import { AmenitySidebar } from './AmenitySidebar'

export function AmenityPage() {
  const { towerId, amenityId } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const lang = langFrom(searchParams)
  const tower = getTower(towerId)
  const amenity = getAmenity(amenityId)
  const scene = getScene(amenity?.sceneId)
  const canTour = Boolean(tower && tower.unitIds.includes(unit2br.id))
  const visibleAmenities = canTour ? amenities : amenities.filter((item) => item.category === 'exterior')

  useEffect(() => {
    if (!tower || !amenity) return
    document.title = `${amenity.name} — ${tower.name} | IMKAN`
    document.documentElement.lang = lang
    amenities.forEach((item) => preloadImage(item.thumbnail))
  }, [amenity, lang, tower])

  useEffect(() => {
    if (!amenity || amenity.category !== 'interior' || !canTour) return
    navigate(withLang(`/units/${unit2br.id}/tour/${unit2br.firstSceneId}`, lang), { replace: true })
  }, [amenity, canTour, lang, navigate])

  if (!tower || !amenity || !scene) {
    return (
      <main className="min-h-[100dvh] bg-ink-950">
        <ErrorState
          title="Amenity not found"
          message="This scene is not part of the pilot data set."
          action={
            <Button variant="secondary" onClick={() => navigate(projectHref({ lang }))}>
              Return to the master plan
            </Button>
          }
        />
      </main>
    )
  }

  const handleAmenity = (nextId: string) => {
    if (nextId === '2bhk-tour') {
      navigate(withLang(`/units/${unit2br.id}/tour/${unit2br.firstSceneId}`, lang))
      return
    }
    navigate(withLang(`/towers/${tower.id}/amenities/${nextId}`, lang))
  }

  const handleScene = (nextSceneId: string) => {
    const nextAmenity = amenities.find((item) => item.sceneId === nextSceneId)
    if (nextAmenity) handleAmenity(nextAmenity.id)
  }

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden bg-ink-950">
      <TopNav
        masterPlanHref={projectHref({ tower: tower.id, lang })}
        crumbs={[
          { label: project.name, to: projectHref({ tower: tower.id, lang }) },
          { label: tower.name, to: withLang(`/towers/${tower.id}`, lang) },
          { label: amenity.name },
        ]}
      />

      <PanoramaViewer scene={scene} onNavigate={handleScene} controlsClassName="bottom-28 lg:bottom-6" />

      <AmenitySidebar
        towerId={tower.id}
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
