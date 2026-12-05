import { useEffect, useState } from 'react'
import type { Project, Tower, ViewTag } from '../../data/types'
import { ArrowRight, ArrowUpRight, Building, ChevronDown, MapIcon } from '../../components/ui/Icons'
import { Button, LinkButton } from '../../components/ui/Button'
import { cn } from '../../lib/cn'

const viewLabels: Record<ViewTag, string> = {
  sea: 'Sea view',
  'partial-sea': 'Partial sea view',
  pool: 'Pool view',
  heritage: 'Heritage museum',
}

/** An exterior 360° that can be entered straight from the master plan. */
export type AmenityLink = {
  id: string
  name: string
  /** The amenity's own tower; null for a project-wide 360° that opens on its own. */
  towerId: string | null
}

type BuildingPanelProps = {
  project: Project
  towers: readonly Tower[]
  selected: Tower | null
  amenityLinks: readonly AmenityLink[]
  onSelect: (tower: Tower) => void
  onExplore: (tower: Tower) => void
  onAmenity: (link: AmenityLink) => void
  onClear: () => void
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[0.58rem] font-semibold uppercase tracking-[0.18em] text-bone-500">{label}</p>
      <p className="mt-1 text-lg font-medium tracking-tight text-bone-50">{value}</p>
    </div>
  )
}

export function BuildingPanel({
  project,
  towers,
  selected,
  amenityLinks,
  onSelect,
  onExplore,
  onAmenity,
  onClear,
}: BuildingPanelProps) {
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    if (selected && typeof window !== 'undefined' && window.innerWidth < 1024) setMobileOpen(true)
  }, [selected])

  return (
    <aside className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex justify-center px-3 pb-3 lg:inset-y-0 lg:left-0 lg:right-auto lg:items-center lg:justify-start lg:px-6 lg:pb-0 xl:px-10">
      <div
        className={cn(
          'panel-scroll pointer-events-auto w-full overflow-y-auto rounded-[1.75rem] border border-white/12 bg-ink-950/72 p-5 shadow-[0_30px_80px_rgba(0,0,0,0.45)] backdrop-blur-2xl lg:max-h-[calc(100dvh-10rem)] lg:w-[380px] lg:p-7',
          mobileOpen ? 'max-h-[70dvh]' : 'max-h-none',
        )}
      >
        <button
          type="button"
          onClick={() => setMobileOpen((value) => !value)}
          aria-expanded={mobileOpen}
          className="flex w-full items-center justify-between gap-4 text-left lg:hidden"
        >
          <span>
            <span className="block text-[0.55rem] font-semibold uppercase tracking-[0.2em] text-bone-500">
              Master plan
            </span>
            <span className="mt-1 block text-lg font-medium tracking-tight text-white">
              {selected?.name ?? project.name}
            </span>
            <span className="mt-0.5 block text-[0.62rem] text-bone-300">
              {selected ? selected.code : `${project.towers} towers · ${project.availableUnits} available`}
            </span>
          </span>
          <ChevronDown
            className={cn('h-4 w-4 shrink-0 text-bone-300 transition-transform', mobileOpen ? 'rotate-180' : '')}
          />
        </button>

        <div className={cn('mt-5 lg:mt-0', mobileOpen ? 'block' : 'hidden lg:block')}>
          <div className="flex items-center justify-between gap-4">
            <p className="eyebrow">Master plan</p>
            {selected ? (
              <button
                type="button"
                onClick={onClear}
                className="rounded-full border border-white/15 px-3 py-1 text-[0.58rem] font-semibold uppercase tracking-[0.16em] text-bone-300 transition-colors hover:border-white/35 hover:text-white"
              >
                All towers
              </button>
            ) : null}
          </div>

          {selected ? (
            <div className="rise-enter mt-4">
              <p className="text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-brand-400">{selected.code}</p>
              <h1 className="mt-2 text-3xl font-medium tracking-[-0.04em] text-white sm:text-[2.2rem]">
                {selected.name}
              </h1>
              <p className="mt-1.5 text-sm text-bone-300">
                {project.name} · {project.location}
              </p>

              <div className="mt-5 flex flex-wrap gap-1.5">
                {selected.views.map((view) => (
                  <span
                    key={view}
                    className="rounded-full border border-white/15 px-2.5 py-1 text-[0.6rem] font-medium text-bone-200"
                  >
                    {viewLabels[view]}
                  </span>
                ))}
              </div>

              <div className="mt-6 grid grid-cols-3 gap-4 border-y border-white/10 py-4">
                <Stat label="Floors" value={String(selected.floors)} />
                <Stat
                  label="Available"
                  value={selected.availableUnits ? String(selected.availableUnits) : 'On request'}
                />
                <Stat label="Handover" value={selected.handover} />
              </div>

              <p className="mt-4 text-[0.82rem] leading-6 text-bone-200">{selected.description}</p>

              {selected.placeholder ? (
                <p className="mt-3 rounded-xl border border-amber-200/20 bg-amber-200/5 px-3 py-2 text-[0.66rem] leading-5 text-amber-100/80">
                  Pilot placeholder: tower name, floors and views are configurable until the client tower schedule is
                  supplied.
                </p>
              ) : null}

              {selected.websiteUrl ? (
                <div className="mt-4">
                  <p className="text-[0.55rem] font-semibold uppercase tracking-[0.18em] text-bone-500">Website</p>
                  <a
                    href={selected.websiteUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-flex max-w-full items-center gap-1.5 truncate text-[0.7rem] text-bone-200 underline decoration-white/20 underline-offset-4 transition-colors hover:text-white"
                  >
                    {selected.websiteUrl}
                    <ArrowUpRight className="h-3 w-3 shrink-0" />
                  </a>
                </div>
              ) : null}

              <div className="mt-6 flex flex-col gap-2">
                {selected.websiteUrl ? (
                  <LinkButton
                    href={selected.websiteUrl}
                    target="_blank"
                    rel="noreferrer"
                    size="lg"
                    className="w-full justify-between"
                  >
                    Visit website
                    <ArrowUpRight className="h-4 w-4" />
                  </LinkButton>
                ) : (
                  <>
                    <Button size="lg" onClick={() => onExplore(selected)} className="w-full justify-between">
                      Explore tower
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                    {amenityLinks.map((link, index) =>
                      index === 0 ? (
                        <Button
                          key={link.id}
                          variant="secondary"
                          size="md"
                          onClick={() => onAmenity(link)}
                          className="w-full justify-between"
                        >
                          <span className="flex items-center gap-2">
                            <MapIcon className="h-4 w-4" />
                            Walk the {link.name}
                          </span>
                          <ArrowUpRight className="h-4 w-4" />
                        </Button>
                      ) : (
                        <Button
                          key={link.id}
                          variant="ghost"
                          size="sm"
                          onClick={() => onAmenity(link)}
                          className="w-full justify-between px-1"
                        >
                          <span>Walk the {link.name}</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      ),
                    )}
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="rise-enter mt-4">
              <h1 className="text-3xl font-medium tracking-[-0.04em] text-white sm:text-[2.2rem]">{project.name}</h1>
              <p className="mt-1.5 text-sm text-bone-300">
                {project.location}, {project.city}
              </p>

              <div className="mt-6 grid grid-cols-3 gap-4 border-y border-white/10 py-4">
                <Stat label="Towers" value={String(project.towers)} />
                <Stat label="Available" value={String(project.availableUnits)} />
                <Stat label="Handover" value={project.handover} />
              </div>

              <div className="mt-6 flex items-center justify-between">
                <p className="eyebrow">Select a tower</p>
                <span className="text-[0.6rem] text-bone-500">{towers.length} in this view</span>
              </div>

              <div className="mt-3 space-y-1.5">
                {towers.map((tower) => (
                  <button
                    key={tower.id}
                    type="button"
                    onClick={() => onSelect(tower)}
                    className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-transparent px-3 py-2.5 text-left transition-colors hover:border-white/10 hover:bg-white/6"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/12 bg-white/4 text-bone-200">
                        <Building className="h-3.5 w-3.5" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-[0.82rem] font-medium text-bone-50">{tower.name}</span>
                        <span className="block text-[0.6rem] uppercase tracking-[0.16em] text-bone-500">
                          {tower.code}
                        </span>
                      </span>
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-bone-500 transition-transform group-hover:translate-x-0.5 group-hover:text-white" />
                  </button>
                ))}
              </div>

              {/* The exterior 360°s belong to the project, so they can be entered
                  before any tower is selected. */}
              {amenityLinks.length > 0 ? (
                <div className="mt-6 border-t border-white/10 pt-4">
                  <div className="flex items-center justify-between">
                    <p className="eyebrow">Exterior views</p>
                    <span className="text-[0.55rem] uppercase tracking-[0.14em] text-bone-500">360°</span>
                  </div>
                  <div className="mt-3 flex flex-col gap-2">
                    {amenityLinks.map((link) => (
                      <Button
                        key={link.id}
                        variant="secondary"
                        size="md"
                        onClick={() => onAmenity(link)}
                        className="w-full justify-between"
                      >
                        <span className="flex items-center gap-2">
                          <MapIcon className="h-4 w-4" />
                          Walk the {link.name}
                        </span>
                        <ArrowUpRight className="h-4 w-4" />
                      </Button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          )}


          <div className="mt-6 flex items-center justify-between gap-3 border-t border-white/10 pt-4 text-[0.56rem] uppercase tracking-[0.16em] text-bone-500">
            <span>{project.coordinates}</span>
            <span className="flex items-center gap-1.5">
              <span className="h-1 w-1 rounded-full bg-brand-400" />
              Pilot
            </span>
          </div>
        </div>
      </div>
    </aside>
  )
}
