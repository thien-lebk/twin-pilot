import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { TopNav } from '../../components/layout/TopNav'
import { useTransition } from '../../components/transitions/TransitionProvider'
import { project } from '../../data/project'
import { getTower, towers } from '../../data/towers'
import type { Tower, ViewTag } from '../../data/types'
import { preloadImage } from '../../lib/preload'
import { langFrom, withLang } from '../../lib/projectRoutes'
import { BuildingPanel } from './BuildingPanel'
import { MasterPlanStage } from './MasterPlanStage'
import { ViewFilters } from './ViewFilters'

type FilterId = 'all' | ViewTag

export function MasterPlanPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const lang = langFrom(searchParams)
  const selectedId = getTower(searchParams.get('tower') ?? undefined)?.id ?? null
  const [activeFilter, setActiveFilter] = useState<FilterId>('all')
  const { play, preload } = useTransition()
  const selected = getTower(selectedId ?? undefined) ?? null

  const selectTower = (towerId: string) => {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        next.set('lang', lang)
        next.set('tower', towerId)
        return next
      },
      { replace: true },
    )
  }

  const clearSelection = () => {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        next.set('lang', lang)
        next.delete('tower')
        return next
      },
      { replace: true },
    )
  }

  useEffect(() => {
    document.title = 'The Artery — Master plan | IMKAN'
    document.documentElement.lang = lang
    preloadImage('/media/towers/tower-view-1920.webp')
    preloadImage('/media/cards/pool-card-960.webp')
    preloadImage('/media/posters/master-to-promenade.webp')
  }, [lang])

  useEffect(() => {
    if (!selected) return
    preloadImage('/media/posters/master-to-tower.webp')
  }, [selected])

  const towerTransition = (tower: Tower) => ({
    base: '/media/transitions/master-to-tower',
    poster: '/media/posters/master-to-tower.webp',
    destination: withLang(`/towers/${tower.id}`, lang),
    label: `Entering ${tower.name}`,
    caption: 'Master plan to tower view',
  })

  const handleExplore = (tower: Tower) => {
    if (tower.websiteUrl) {
      window.open(tower.websiteUrl, '_blank', 'noopener,noreferrer')
      return
    }
    play(towerTransition(tower))
  }

  const handlePromenade = () => {
    const towerId = selected?.id ?? 'sunstone'
    play({
      base: '/media/transitions/master-to-promenade',
      poster: '/media/posters/master-to-promenade.webp',
      destination: withLang(`/towers/${towerId}/amenities/promenade`, lang),
      label: 'Walking the promenade',
      caption: 'Master plan to waterfront promenade',
    })
  }

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden bg-ink-950">
      <TopNav
        crumbs={[
          { label: 'Global projects', to: '/' },
          { label: project.district },
          { label: project.name },
        ]}
        showMasterPlanLink={false}
      />

      <MasterPlanStage
        towers={towers}
        selectedId={selectedId}
        activeFilter={activeFilter}
        onSelect={(tower) => selectTower(tower.id)}
        onPreload={(tower) => preload(towerTransition(tower))}
      />

      <BuildingPanel
        project={project}
        towers={towers}
        selected={selected}
        onSelect={(tower) => selectTower(tower.id)}
        onExplore={handleExplore}
        onPromenade={handlePromenade}
        onClear={clearSelection}
      />

      <ViewFilters active={activeFilter} onChange={setActiveFilter} />
    </main>
  )
}
