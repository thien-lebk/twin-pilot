import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { TopNav } from '../../components/layout/TopNav'
import { useTransition } from '../../components/transitions/TransitionProvider'
import type { Tower, ViewTag } from '../../data/types'
import { useProjectBundle } from '../../lib/projectData'
import { findTransitionClip } from '../../lib/transitionClips'
import { preloadImage } from '../../lib/preload'
import { langFrom, withLang } from '../../lib/projectRoutes'
import { BuildingPanel } from './BuildingPanel'
import { MasterPlanStage } from './MasterPlanStage'
import { ViewFilters } from './ViewFilters'

type FilterId = 'all' | ViewTag

export function MasterPlanPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { project, masterplan, towers, amenities, transitionClips, filters } = useProjectBundle()
  const navigate = useNavigate()
  const lang = langFrom(searchParams)
  const requestedTower = searchParams.get('tower')
  const selectedId = towers.find((tower) => tower.id === requestedTower)?.id ?? null
  const [activeFilter, setActiveFilter] = useState<FilterId>('all')
  const { play, preload } = useTransition()
  const selected = towers.find((tower) => tower.id === selectedId) ?? null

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
    document.title = `${project.name} — Master plan | IMKAN`
    document.documentElement.lang = lang
    preloadImage('/media/towers/tower-view-1920.webp')
    preloadImage('/media/cards/pool-card-960.webp')
    preloadImage('/media/posters/master-to-promenade.webp')
  }, [lang, project.name])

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
    brand: project.name,
  })

  const handleExplore = (tower: Tower) => {
    if (tower.websiteUrl) {
      window.open(tower.websiteUrl, '_blank', 'noopener,noreferrer')
      return
    }
    play(towerTransition(tower))
  }

  // The CTA follows whatever exterior amenity the tower actually has; a project
  // without exterior amenities simply shows no button.
  const promenade = (() => {
    const towerId = selected?.id ?? towers[0]?.id
    if (!towerId) return null
    const forTower = amenities.filter(
      (item) => item.category === 'exterior' && (!item.towerId || item.towerId === towerId),
    )
    const first = forTower.find((item) => Boolean(item.towerId)) ?? forTower[0]
    return first ? { id: first.id, name: first.name } : null
  })()

  const handlePromenade = (amenityId: string) => {
    const towerId = selected?.id ?? towers[0]?.id
    if (!towerId) return
    const destination = withLang(`/towers/${towerId}/amenities/${amenityId}`, lang)
    const clip = findTransitionClip(transitionClips, 'masterplan', 'amenity', amenityId)
    if (!clip) {
      navigate(destination)
      return
    }
    play({
      base: clip.videoBase,
      poster: clip.poster,
      destination,
      label: clip.label || (promenade ? `Walking the ${promenade.name}` : 'Walking the promenade'),
      caption: clip.caption,
      brand: project.name,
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
        masterplan={masterplan}
        projectName={project.name}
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
        promenade={promenade}
        onPromenade={handlePromenade}
        onClear={clearSelection}
      />

      <ViewFilters active={activeFilter} filters={filters} onChange={setActiveFilter} />
    </main>
  )
}
