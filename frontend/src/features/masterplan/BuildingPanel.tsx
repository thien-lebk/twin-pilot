import { useEffect, useState } from "react"
import type { Project, Tower, ViewTag } from "../../data/types"
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Waves,
} from "../../components/ui/Icons"
import { PlaceCard } from "../../components/ui/PlaceCard"
import { cn } from "../../lib/cn"

const viewLabels: Record<ViewTag, string> = {
  sea: "Sea view",
  "partial-sea": "Partial sea view",
  pool: "Pool view",
  heritage: "Heritage museum",
}

/** An exterior 360° that can be entered straight from the master plan. */
export type AmenityLink = {
  id: string
  name: string
  /** The amenity's own tower; null for a project-wide 360° that opens on its own. */
  towerId: string | null
  thumbnail: string
}

type BuildingPanelProps = {
  project: Project
  /** The tower whose card is open; the plan selects it, so there is no list here. */
  selected: Tower | null
  amenityLinks: readonly AmenityLink[]
  onExplore: (tower: Tower) => void
  onAmenity: (link: AmenityLink) => void
  onClear: () => void
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-950/50">
        {label}
      </p>
      <p className="mt-1 text-base font-semibold tracking-tight text-ink-950">
        {value}
      </p>
    </div>
  )
}

function AmenitiesPanel({
  links,
  onAmenity,
}: {
  links: readonly AmenityLink[]
  onAmenity: (link: AmenityLink) => void
}) {
  if (links.length === 0) return null

  return (
    <details
      open
      className="glass-panel group overflow-hidden rounded-shared text-ink-950"
    >
      <summary className="flex cursor-pointer list-none items-center justify-center gap-2 px-4 py-4 text-[15px] font-semibold [&::-webkit-details-marker]:hidden">
        <span className="flex shrink-0 items-center">
          <Waves className="size-4 shrink-0" />
        </span>
        <div className="flex h-full min-w-0 flex-1 items-center gap-2 text-left leading-none">
          <span className="truncate translate-y-px">Amenities</span>
          <div className="flex shrink-0 items-center gap-2">
            <span className="inline-flex size-5 items-center justify-center rounded-full bg-white/65 text-[12px] font-bold leading-none text-brand-500">
              <span className="translate-y-px">{links.length}</span>
            </span>
          </div>
        </div>
        <ChevronDown className="size-5 shrink-0 transition-transform duration-200 group-open:rotate-180" />
      </summary>

      <div className="elegant-scrollbar max-h-[calc(100dvh-14rem)] overflow-y-auto border-t border-black/5 p-3">
        <div className="elegant-scrollbar space-y-3 overflow-x-hidden overscroll-contain pr-1">
          {links.map((link) => (
            <article
              key={link.id}
              className="relative h-24 overflow-hidden rounded-shared bg-black/20"
            >
              <img
                src={link.thumbnail}
                alt=""
                className="absolute inset-0 size-full object-cover"
              />
              <div className="absolute inset-0 bg-linear-to-br from-black/80 via-black/30 to-black/70" />
              <div className="absolute inset-0 p-3">
                <h3 className="line-clamp-2 max-w-44 text-sm font-semibold leading-tight text-white">
                  {link.name}
                </h3>
                <button
                  type="button"
                  onClick={() => onAmenity(link)}
                  aria-label={`View ${link.name}`}
                  className="absolute bottom-3 right-3 cursor-pointer rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-950 shadow-sm transition hover:bg-white/90"
                >
                  <span className="inline-block translate-y-px">View</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </details>
  )
}

export function BuildingPanel({
  project,
  selected,
  amenityLinks,
  onExplore,
  onAmenity,
  onClear,
}: BuildingPanelProps) {
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    if (selected && typeof window !== "undefined" && window.innerWidth < 1024)
      setMobileOpen(true)
  }, [selected])

  const headline = selected?.name ?? project.name
  const address = selected
    ? `${project.name} · ${project.location}`
    : `${project.district} ${project.location}, ${project.city}, UAE`

  return (
    <aside className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex justify-center px-3 pb-3 lg:inset-y-0 lg:left-0 lg:right-auto lg:items-center lg:justify-start lg:px-6 lg:pb-0 xl:px-10">
      <div className="pointer-events-auto w-full lg:w-[360px] xl:w-[380px]">
        <button
          type="button"
          onClick={() => setMobileOpen((value) => !value)}
          aria-expanded={mobileOpen}
          className="glass-panel flex w-full items-center justify-between gap-3 rounded-shared px-4 py-3 text-left text-ink-950 lg:hidden"
        >
          <span className="min-w-0">
            <span className="block text-[9px] font-semibold uppercase tracking-[0.18em] text-ink-950/50">
              Master plan
            </span>
            <span className="mt-0.5 block truncate text-base font-bold text-ink-950">
              {headline}
            </span>
            <span className="mt-0.5 block truncate text-[11px] text-ink-950/60">
              {selected
                ? selected.code
                : `${project.towers} towers · ${project.availableUnits} available`}
            </span>
          </span>
          <ChevronDown
            className={cn(
              "size-4 shrink-0 text-ink-950/60 transition-transform duration-200",
              mobileOpen && "rotate-180",
            )}
          />
        </button>

        <div
          className={cn(
            "elegant-scrollbar mt-2 flex-col gap-3 lg:mt-0 lg:flex lg:max-h-[calc(100dvh-11rem)] lg:overflow-y-auto lg:pr-1",
            mobileOpen ? "flex max-h-[70dvh] overflow-y-auto pr-1" : "hidden",
          )}
        >
          <AmenitiesPanel links={amenityLinks} onAmenity={onAmenity} />

          {selected ? (
            <PlaceCard
              image={selected.heroImage}
              imageAlt={`${selected.name} exterior`}
              badge={selected.code}
              title={headline}
              address={address}
              headingLevel="h1"
              onClose={onClear}
              closeLabel="Clear tower selection"
              footer={
                selected ? (
                  selected.websiteUrl ? (
                    <a
                      href={selected.websiteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="primary-gradient-button w-full justify-center"
                    >
                      <span className="translate-y-px">Visit website</span>
                      <ArrowUpRight className="size-4 shrink-0" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onExplore(selected)}
                      className="primary-gradient-button w-full justify-center"
                    >
                      <span className="translate-y-px">Explore Project</span>
                    </button>
                  )
                ) : null
              }
            >
              {selected.websiteUrl ? (
                <div className="space-y-4 px-3 pb-1 pt-3 md:px-4">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-950/50">
                      Website
                    </p>
                    <a
                      href={selected.websiteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex max-w-full items-center gap-1.5 truncate text-xs text-ink-950/80 underline decoration-ink-950/20 underline-offset-4 transition-colors hover:text-ink-950"
                    >
                      {selected.websiteUrl}
                      <ArrowUpRight className="size-3 shrink-0" />
                    </a>
                  </div>
                </div>
              ) : null}
            </PlaceCard>
          ) : null}
        </div>
      </div>
    </aside>
  )
}
