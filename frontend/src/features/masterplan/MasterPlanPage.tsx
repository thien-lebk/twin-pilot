import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { TopNav } from '../../components/layout/TopNav'
import { useTransition } from '../../components/transitions/TransitionProvider'
import type { Tower } from '../../data/types'
import { useProjectBundle } from '../../lib/projectData'
import { journeyPoster, journeyText, resolveJourneyClip } from '../../lib/transitionClips'
import { preloadImage } from '../../lib/preload'
import { amenityHref, cityHref, langFrom, portfolioHref, withLang } from '../../lib/projectRoutes'
import { BuildingPanel, type AmenityLink, type TowerAnchor } from './BuildingPanel'
import { MasterPlanStage, type PlanMarker } from './MasterPlanStage'

export function MasterPlanPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { project, masterplan, towers, amenities, transitionClips } = useProjectBundle()
  const navigate = useNavigate()
  const lang = langFrom(searchParams)
  const requestedTower = searchParams.get('tower')
  const selectedId = towers.find((tower) => tower.id === requestedTower)?.id ?? null
  const { play, preload } = useTransition()
  const selected = towers.find((tower) => tower.id === selectedId) ?? null
  // The stage reports where the open tower sits, so its card can point at it.
  const [towerAnchor, setTowerAnchor] = useState<TowerAnchor | null>(null)
  // The plan's amenity points belong to the Amenities panel: collapsing it takes
  // them off the plan too.
  const [amenitiesOpen, setAmenitiesOpen] = useState(true)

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

  // The entry film is content: a clip authored for this tower wins, a clip
  // authored for every tower covers the rest, and the bundled film keeps the
  // journey animated before anything is authored.
  const towerTransition = (tower: Tower) => {
    // One clip covers both legs: a film authored tower → plan enters the tower
    // backwards when there is no film for this direction.
    const journey = resolveJourneyClip(transitionClips, 'masterplan', 'tower', { towerId: tower.id })
    const text = journeyText(journey, {
      label: `Entering ${tower.name}`,
      caption: 'Master plan to tower view',
    })
    return {
      base: journey?.clip.videoBase ?? '/media/transitions/master-to-tower',
      poster: journey ? journeyPoster(journey) : '/media/posters/master-to-tower.webp',
      sequence: journey?.clip.frames,
      reverse: journey?.reverse,
      destination: withLang(`/towers/${tower.id}`, lang),
      label: text.label,
      caption: text.caption,
      brand: project.name,
    }
  }

  // Selecting a tower is a commitment: warm its film and its hero before the
  // visitor reaches the Explore button (touch devices never hover).
  useEffect(() => {
    if (!selected) return
    preload(towerTransition(selected), { full: true })
    preloadImage(selected.heroImage)
  }, [selected, transitionClips, lang, preload, project.name])

  // Every exterior 360° of the project is reachable from here, with or without a
  // tower selected: the amenity page opens under the amenity's own tower, or the
  // current / first tower for a project-wide one. A view is only offered when the
  // master plan has a clip to enter it, so the panel never plays a journey
  // without its transition.
  // The film that enters a 360° from the plan. The master plan only lists the
  // views it can animate, so the button and the video can never disagree.
  const entryClip = useCallback(
    (amenityId: string, amenityTowerId: string | null) => {
      const journey = resolveJourneyClip(transitionClips, 'masterplan', 'amenity', {
        amenityId,
        towerId: amenityTowerId,
      })
      return journey ? { ...journey, towerId: amenityTowerId } : null
    },
    [transitionClips],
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
        .map((amenity) => ({
          id: amenity.id,
          name: amenity.name,
          group: amenity.group ?? null,
          hotspot: amenity.hotspot ?? null,
          towerId: amenity.towerId,
          thumbnail: amenity.thumbnail,
        }))
        // Only offer a view this panel can actually animate (§3.10).
        .filter((link) => entryClip(link.id, link.towerId) !== null),
    [amenities, entryClip, selected],
  )

  useEffect(() => {
    // Warm the clips of the amenities on screen so the first click plays at once.
    for (const link of amenityLinks.slice(0, 2)) {
      const entry = entryClip(link.id, link.towerId)
      if (entry) {
        preload({
          base: entry.clip.videoBase,
          poster: journeyPoster(entry),
          destination: '',
          label: entry.clip.label,
          sequence: entry.clip.frames,
          reverse: entry.reverse,
        })
      }
    }
  }, [amenityLinks, entryClip, preload])

  // Only points with coordinates can be drawn; the others stay panel-only.
  const planMarkers = useMemo<PlanMarker[]>(
    () =>
      amenityLinks.flatMap((link) =>
        link.hotspot
          ? [{ id: link.id, name: link.name, x: link.hotspot.x, y: link.hotspot.y, label: link.hotspot.label }]
          : [],
      ),
    [amenityLinks],
  )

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
    const text = journeyText(entry, {
      label: `Walking the ${link.name}`,
      caption: 'Master plan to amenity view',
    })
    play({
      base: clip.videoBase,
      poster: journeyPoster(entry),
      sequence: clip.frames,
      reverse: entry.reverse,
      destination,
      label: text.label,
      caption: text.caption,
      brand: project.name,
    })
  }

  const handleMarker = useCallback(
    (amenityId: string) => {
      const link = amenityLinks.find((item) => item.id === amenityId)
      if (link) handleAmenity(link)
    },
    [amenityLinks, handleAmenity],
  )

  const handleExplore = (tower: Tower) => {
    if (tower.websiteUrl) {
      window.open(tower.websiteUrl, '_blank', 'noopener,noreferrer')
      return
    }
    play(towerTransition(tower))
  }

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden bg-ink-950">
      {/* The panel no longer carries the project name, so the page keeps a title. */}
      {selected ? null : <h1 className="sr-only">{project.name} master plan</h1>}
      <TopNav
        crumbs={[
          { label: 'Projects Portfolio', to: portfolioHref(lang) },
          { label: project.city, to: cityHref(lang) },
          { label: project.district },
        ]}
      />

      <MasterPlanStage
        masterplan={masterplan}
        projectName={project.name}
        towers={towers}
        markers={planMarkers}
        onMarker={handleMarker}
        showMarkers={amenitiesOpen}
        selectedId={selectedId}
        onSelect={(tower) => selectTower(tower.id)}
        onPreload={(tower) => preload(towerTransition(tower))}
        onAnchor={setTowerAnchor}
      />

      <BuildingPanel
        project={project}
        anchor={towerAnchor}
        selected={selected}
        amenityLinks={amenityLinks}
        onExplore={handleExplore}
        onAmenity={handleAmenity}
        onClear={clearSelection}
        amenitiesOpen={amenitiesOpen}
        onAmenitiesOpenChange={setAmenitiesOpen}
      />
    </main>
  )
}
