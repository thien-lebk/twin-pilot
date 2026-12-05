import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { TopNav } from '../../components/layout/TopNav'
import { useTransition } from '../../components/transitions/TransitionProvider'
import type { Tower, ViewTag } from '../../data/types'
import { useProjectBundle } from '../../lib/projectData'
import { findTransitionClip } from '../../lib/transitionClips'
import { preloadImage } from '../../lib/preload'
import { amenityHref, langFrom, withLang } from '../../lib/projectRoutes'
import { BuildingPanel, type AmenityLink } from './BuildingPanel'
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
  }, [lang, project.name])

  useEffect(() => {
    if (!selected) return
    const clip = findTransitionClip(transitionClips, 'masterplan', 'tower', { towerId: selected.id })
    preloadImage(clip?.poster ?? '/media/posters/master-to-tower.webp')
  }, [selected, transitionClips])

  // The entry film is content: a clip authored for this tower wins, a clip
  // authored for every tower covers the rest, and the bundled film keeps the
  // journey animated before anything is authored.
  const towerTransition = (tower: Tower) => {
    const clip = findTransitionClip(transitionClips, 'masterplan', 'tower', { towerId: tower.id })
    return {
      base: clip?.videoBase ?? '/media/transitions/master-to-tower',
      poster: clip?.poster ?? '/media/posters/master-to-tower.webp',
      destination: withLang(`/towers/${tower.id}`, lang),
      label: clip?.label || `Entering ${tower.name}`,
      caption: clip?.caption ?? 'Master plan to tower view',
      brand: project.name,
    }
  }

  // Every exterior 360° of the project is reachable from here, with or without a
  // tower selected: the amenity page opens under the amenity's own tower, or the
  // current / first tower for a project-wide one. A view is only offered when the
  // master plan has a clip to enter it, so the panel never plays a journey
  // without its transition.
  // The film that enters a 360° from here: the plan-level clip first, then — once
  // a tower is selected — that tower's own tower → amenity clip, which lands the
  // visitor inside the building they picked.
  const entryClip = useCallback(
    (amenityId: string, amenityTowerId: string | null) => {
      const fromPlan = findTransitionClip(transitionClips, 'masterplan', 'amenity', {
        amenityId,
        towerId: amenityTowerId,
      })
      if (fromPlan) return { clip: fromPlan, towerId: amenityTowerId }
      if (!selected) return null
      const fromTower = findTransitionClip(transitionClips, 'tower', 'amenity', {
        amenityId,
        towerId: selected.id,
      })
      return fromTower ? { clip: fromTower, towerId: selected.id } : null
    },
    [selected, transitionClips],
  )

  const amenityLinks = useMemo<AmenityLink[]>(
    () =>
      amenities
        .filter((amenity) => amenity.category === 'exterior')
        .filter((amenity) => !selected || !amenity.towerId || amenity.towerId === selected.id)
        .sort((a, b) =>
          selected
            ? Number(Boolean(b.towerId)) - Number(Boolean(a.towerId))
            : Number(Boolean(a.towerId)) - Number(Boolean(b.towerId)),
        )
        .map((amenity) => ({ id: amenity.id, name: amenity.name, towerId: amenity.towerId }))
        // Only offer a view this panel can actually animate (§3.10).
        .filter((link) => entryClip(link.id, link.towerId) !== null),
    [amenities, entryClip, selected],
  )

  useEffect(() => {
    // Warm the clips of the amenities on screen so the first click plays at once.
    for (const link of amenityLinks.slice(0, 2)) {
      const entry = entryClip(link.id, link.towerId)
      if (entry) {
        preload({ base: entry.clip.videoBase, poster: entry.clip.poster, destination: '', label: entry.clip.label })
      }
    }
  }, [amenityLinks, entryClip, preload])

  const handleAmenity = (link: AmenityLink) => {
    const entry = entryClip(link.id, link.towerId)
    const destination = amenityHref({
      slug: project.slug,
      towerId: entry?.towerId ?? link.towerId,
      amenityId: link.id,
      lang,
    })
    if (!entry) {
      navigate(destination)
      return
    }
    const { clip } = entry
    play({
      base: clip.videoBase,
      poster: clip.poster,
      destination,
      label: clip.label || `Walking the ${link.name}`,
      caption: clip.caption,
      brand: project.name,
    })
  }

  const handleExplore = (tower: Tower) => {
    if (tower.websiteUrl) {
      window.open(tower.websiteUrl, '_blank', 'noopener,noreferrer')
      return
    }
    play(towerTransition(tower))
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
        amenityLinks={amenityLinks}
        onSelect={(tower) => selectTower(tower.id)}
        onExplore={handleExplore}
        onAmenity={handleAmenity}
        onClear={clearSelection}
      />

      <ViewFilters active={activeFilter} filters={filters} onChange={setActiveFilter} />
    </main>
  )
}
