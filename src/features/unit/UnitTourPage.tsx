import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { TopNav } from '../../components/layout/TopNav'
import { ErrorState } from '../../components/ui/Feedback'
import { Button } from '../../components/ui/Button'
import { project } from '../../data/project'
import { getScene } from '../../data/scenes'
import { getUnit } from '../../data/unit'
import { preloadImage } from '../../lib/preload'
import { hasSeenTourHint, markTourHintSeen } from '../../lib/storage'
import { FloorPlanModal } from './FloorPlanModal'
import { HowToNavigate } from './HowToNavigate'
import { UnitInfoPanel } from './UnitInfoPanel'
import { PanoramaViewer } from '../tour/PanoramaViewer'

export function UnitTourPage() {
  const { unitId, sceneId } = useParams()
  const navigate = useNavigate()
  const unit = getUnit(unitId)
  const scene = getScene(sceneId ?? unit?.firstSceneId)
  const [planOpen, setPlanOpen] = useState(false)
  const [hintOpen, setHintOpen] = useState(() => !hasSeenTourHint())

  const validScene = scene && unit?.scenes.includes(scene.id) ? scene : null

  useEffect(() => {
    if (!unit) return
    document.title = `${unit.code} — 360 tour | IMKAN`
    unit.scenes.forEach((id) => preloadImage(`/media/panoramas/${id}-1024.webp`))
  }, [unit])

  useEffect(() => {
    if (!unit) return
    const target = validScene?.id ?? unit.firstSceneId
    if (sceneId !== target) {
      navigate(`/units/${unit.id}/tour/${target}`, { replace: true })
    }
  }, [navigate, sceneId, unit, validScene?.id])

  if (!unit) {
    return (
      <main className="min-h-[100dvh] bg-ink-950">
        <ErrorState
          title="Unit not found"
          message="This residence is not part of the pilot data set."
          action={
            <Button variant="secondary" onClick={() => navigate('/')}>
              Return to the master plan
            </Button>
          }
        />
      </main>
    )
  }

  if (!validScene) {
    return null
  }

  const goToScene = (nextSceneId: string) => {
    navigate(`/units/${unit.id}/tour/${nextSceneId}`, { replace: true })
  }

  const closeHint = () => {
    setHintOpen(false)
    markTourHintSeen()
  }

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden bg-ink-950">
      <TopNav
        masterPlanHref={`/?tower=${unit.towerId}`}
        crumbs={[
          { label: project.name, to: `/?tower=${unit.towerId}` },
          { label: `Floor ${unit.floor}` },
          { label: unit.code },
        ]}
      />

      <PanoramaViewer
        scene={validScene}
        onNavigate={goToScene}
        onHelp={() => setHintOpen(true)}
        controlsClassName="bottom-24 sm:bottom-6"
      />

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

      <div className="pointer-events-none absolute bottom-6 left-6 z-20 hidden items-center gap-2 text-[0.58rem] uppercase tracking-[0.18em] text-bone-300 lg:flex">
        <span className="h-1 w-1 rounded-full bg-brand-400" />
        Drag to look around · scroll to zoom
      </div>

      <FloorPlanModal open={planOpen} unit={unit} onClose={() => setPlanOpen(false)} onSelectRoom={goToScene} />
      <HowToNavigate open={hintOpen} onClose={closeHint} />
    </main>
  )
}
