import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { TopNav } from '../../components/layout/TopNav'
import { ErrorState, LoadingScreen } from '../../components/ui/Feedback'
import { Button } from '../../components/ui/Button'
import { loadUnitTour, useProjectBundle, useProjectHref } from '../../lib/projectData'
import { preloadImage } from '../../lib/preload'
import { useAsyncData } from '../../lib/useAsyncData'
import { langFrom, portfolioHref, withLang } from '../../lib/projectRoutes'
import { hasSeenTourHint, markTourHintSeen } from '../../lib/storage'
import { FloorPlanModal } from './FloorPlanModal'
import { HowToNavigate } from './HowToNavigate'
import { UnitInfoPanel } from './UnitInfoPanel'
import { UnitNavigator } from './UnitNavigator'
import { PanoramaViewer } from '../tour/PanoramaViewer'

export function UnitTourPage() {
  const { unitId, sceneId } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { project } = useProjectBundle()
  const projectHref = useProjectHref()
  const lang = langFrom(searchParams)
  const tourState = useAsyncData((signal) => loadUnitTour(unitId, signal), [unitId])
  const unit = tourState.data?.unit
  const scenes = tourState.data?.scenes ?? []
  const [planOpen, setPlanOpen] = useState(false)
  const [hintOpen, setHintOpen] = useState(() => !hasSeenTourHint())
  const [view, setView] = useState({ yaw: 0, pitch: 0 })

  // `firstSceneId` wins when it still exists; otherwise the first scene of the tour.
  const firstSceneId = unit
    ? scenes.some((item) => item.id === unit.firstSceneId)
      ? unit.firstSceneId
      : scenes[0]?.id
    : undefined
  const requestedSceneId = sceneId ?? firstSceneId
  const scene = scenes.find((item) => item.id === requestedSceneId) ?? null
  const validScene = scene
  // A link to a scene that is not part of this residence is reported instead of
  // silently opening a different room.
  const missingScene = Boolean(unit && sceneId && scenes.length > 0 && !scene)

  // Keep the URL canonical: /units/<id> opens the residence's first scene, while
  // a link to a scene that exists is left exactly as the visitor asked for it.
  useEffect(() => {
    if (!unit || !firstSceneId || sceneId !== undefined) return
    navigate(withLang(`/units/${unit.id}/tour/${firstSceneId}`, lang), { replace: true })
  }, [firstSceneId, lang, navigate, sceneId, unit])

  useEffect(() => {
    if (!unit) return
    document.title = `${unit.code} — 360 tour | IMKAN`
    document.documentElement.lang = lang
    unit.scenes.forEach((id) => preloadImage(`/media/panoramas/${id}-1024.webp`))
  }, [lang, unit])

  const goToScene = (nextSceneId: string) => {
    if (!unit) return
    navigate(withLang(`/units/${unit.id}/tour/${nextSceneId}`, lang), { replace: true })
  }

  if (tourState.loading) return <LoadingScreen label="Loading 360°" />

  if (tourState.error || !unit) {
    return (
      <main className="min-h-[100dvh] bg-ink-950">
        <ErrorState
          title="Unit not found"
          message="This residence is not part of the project content."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={tourState.reload}>Try again</Button>
              <Button variant="secondary" onClick={() => navigate(projectHref({ lang }))}>
                Return to the master plan
              </Button>
            </div>
          }
        />
      </main>
    )
  }

  if (!validScene) {
    return (
      <main className="min-h-[100dvh] bg-ink-950">
        <ErrorState
          title={missingScene ? 'Scene not found' : 'No 360° tour yet'}
          message={
            missingScene
              ? 'This 360° scene is not part of the residence any more. Open the tour from the first scene instead.'
              : 'This residence exists, but no panorama scenes are attached to it in the CMS.'
          }
          action={
            <div className="flex flex-wrap justify-center gap-2">
              {missingScene && firstSceneId ? (
                <Button onClick={() => goToScene(firstSceneId)}>Open the first scene</Button>
              ) : null}
              <Button onClick={() => navigate(withLang(`/towers/${unit.towerId}`, lang))} variant="secondary">
                Back to the tower
              </Button>
              <Button onClick={() => navigate(projectHref({ lang }))} variant="secondary">
                Return to the master plan
              </Button>
            </div>
          }
        />
      </main>
    )
  }

  const closeHint = () => {
    setHintOpen(false)
    markTourHintSeen()
  }

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden bg-ink-950">
      <TopNav
        crumbs={[
          { label: 'Projects Portfolio', to: portfolioHref(lang) },
          { label: project.district, to: projectHref({ tower: unit.towerId, lang }) },
          { label: `Floor ${unit.floor}` },
          { label: unit.code },
        ]}
      />

      <PanoramaViewer
        scene={validScene}
        onNavigate={goToScene}
        onHelp={() => setHintOpen(true)}
        onViewChange={setView}
        initialZoom={0}
        controlsClassName="bottom-24 sm:bottom-6"
      />

      <UnitNavigator unit={unit} scene={validScene} yaw={view.yaw} onSelect={goToScene} />

      <UnitInfoPanel
        unit={unit}
        scene={validScene}
        onRoomSelect={goToScene}
        onSceneSelect={goToScene}
        onOpenPlan={() => setPlanOpen(true)}
        onHelp={() => setHintOpen(true)}
      />

      <div className="pointer-events-none absolute left-1/2 top-24 z-20 hidden -translate-x-1/2 lg:block">
        <div className="rounded-full border border-white/12 bg-ink-950/35 px-4 py-1.5 backdrop-blur-md">
          <p className="text-[0.58rem] font-semibold uppercase tracking-[0.2em] text-bone-200">{validScene.title}</p>
        </div>
      </div>

      <FloorPlanModal open={planOpen} unit={unit} onClose={() => setPlanOpen(false)} onSelectRoom={goToScene} />
      <HowToNavigate open={hintOpen} onClose={closeHint} />
    </main>
  )
}
