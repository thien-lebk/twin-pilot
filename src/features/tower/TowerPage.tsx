import { useEffect } from 'react'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { TopNav } from '../../components/layout/TopNav'
import { useTransition } from '../../components/transitions/TransitionProvider'
import { ErrorState } from '../../components/ui/Feedback'
import { Button } from '../../components/ui/Button'
import { project } from '../../data/project'
import { getTower } from '../../data/towers'
import { unit2br } from '../../data/unit'
import { preloadImage } from '../../lib/preload'
import { langFrom, projectHref, withLang } from '../../lib/projectRoutes'
import { TowerInfoPanel } from './TowerInfoPanel'

export function TowerPage() {
  const { towerId } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { play } = useTransition()
  const tower = getTower(towerId)
  const lang = langFrom(searchParams)

  useEffect(() => {
    if (!tower) return
    document.title = `${tower.name} — The Artery | IMKAN`
    document.documentElement.lang = lang
    preloadImage('/media/panoramas/pool-2048.webp')
    preloadImage('/media/posters/tower-to-pool.webp')
    preloadImage('/media/posters/master-to-tower-reverse.webp')
    if (tower.unitIds.length > 0) preloadImage('/media/panoramas/2bhk-01-1024.webp')
  }, [lang, tower])

  if (!tower) {
    return (
      <main className="min-h-[100dvh] bg-ink-950">
        <ErrorState
          title="Tower not found"
          message="This tower is not part of the pilot data set."
          action={
            <Button onClick={() => navigate(projectHref({ lang }))} variant="secondary">
              Return to the master plan
            </Button>
          }
        />
      </main>
    )
  }

  if (tower.websiteUrl) {
    return <Navigate to={projectHref({ tower: tower.id, lang })} replace />
  }

  const unit = tower.unitIds.includes(unit2br.id) ? unit2br : null
  const canTour = Boolean(unit)

  const handleMasterPlan = () => {
    play({
      base: '/media/transitions/master-to-tower-reverse',
      poster: '/media/posters/master-to-tower-reverse.webp',
      destination: projectHref({ tower: tower.id, lang }),
      label: 'Back to the master plan',
      caption: 'Tower view to master plan',
    })
  }

  const handlePool = () => {
    play({
      base: '/media/transitions/tower-to-pool',
      poster: '/media/posters/tower-to-pool.webp',
      destination: withLang(`/towers/${tower.id}/amenities/pool`, lang),
      label: 'Pool deck',
      caption: 'Tower view to pool amenity',
    })
  }

  const handlePromenade = () => navigate(withLang(`/towers/${tower.id}/amenities/promenade`, lang))

  const handleUnit = () => {
    if (!unit) return
    navigate(withLang(`/units/${unit.id}/tour/${unit.firstSceneId}`, lang))
  }

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden bg-ink-950">
      <div className="absolute inset-0">
        <img
          src="/media/towers/tower-view-1920.webp"
          srcSet="/media/towers/tower-view-1920.webp 1920w, /media/towers/tower-view-3840.webp 3840w"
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
        tower={tower}
        canTour={canTour}
        onBack={handleMasterPlan}
        onPool={handlePool}
        onPromenade={handlePromenade}
        onUnit={handleUnit}
      />

      <div className="pointer-events-none absolute right-6 top-28 z-20 hidden text-right lg:block">
        <p className="text-[0.58rem] font-semibold uppercase tracking-[0.22em] text-bone-300/80">Exterior view</p>
        <p className="mt-1 text-[0.62rem] text-bone-500">Select an amenity to continue</p>
      </div>
    </main>
  )
}
