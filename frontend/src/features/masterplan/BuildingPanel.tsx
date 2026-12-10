import { useEffect, useState } from "react"
import type { Project, Tower } from "../../data/types"
import {
  ArrowUpRight,
  ChevronDown,
  Waves,
} from "../../components/ui/Icons"
import { PlaceCard } from "../../components/ui/PlaceCard"
import { cn } from "../../lib/cn"
import type { TowerAnchor } from "./MasterPlanStage"

export type { TowerAnchor } from "./MasterPlanStage"

const CARD_WIDTH = 300
/** The plan's own column: `lg:w-[288px]` with the aside's `lg:px-6 xl:px-10`. */
const PANEL_WIDTH = 288
/** Smallest gap the card will leave between itself and that column. */
const PANEL_GAP = 4
/** Tower footprint → nearest card edge: the pointer sits in this gap. */
const ANCHOR_GAP = 22

/** The little white pointer between the card and the tower. */
function Pointer({ side }: { side: "left" | "right" }) {
  return (
    <svg
      aria-hidden="true"
      width="8"
      height="20"
      viewBox="0 0 8 20"
      className={cn(
        "pointer-events-none absolute top-1/2 -translate-y-1/2 overflow-visible",
        // The apex faces the tower, so it points away from the card.
        side === "left" ? "right-full -scale-x-100" : "left-full",
      )}
    >
      {/* The plan is bright and the card is white, so the pointer reads by its
          own outline plus a shadow rather than by its fill. */}
      <polygon
        points="0,1 8,10 0,19"
        fill="rgba(255,255,255,0.98)"
        stroke="rgba(15,23,42,0.5)"
        strokeWidth="1"
        style={{ filter: "drop-shadow(0 1px 2px rgba(15,23,42,0.35))" }}
      />
    </svg>
  )
}

/** An exterior 360° that can be entered straight from the master plan. */
export type AmenityLink = {
  id: string
  name: string
  /** Sub-section it belongs to, e.g. "Promenade". */
  group?: string | null
  /** Its labelled point on the plan, when it has one. */
  hotspot?: { x: number; y: number; label?: string } | null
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
  /** The selected tower's screen position; the card points at it. */
  anchor?: TowerAnchor | null
  /** Whether the Amenities panel is expanded; the plan mirrors it. */
  amenitiesOpen: boolean
  onAmenitiesOpenChange: (open: boolean) => void
}


function AmenitiesPanel({
  links,
  onAmenity,
  open,
  onOpenChange,
}: {
  links: readonly AmenityLink[]
  onAmenity: (link: AmenityLink) => void
  /** Controlled by the page: the plan's markers follow this panel. */
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  if (links.length === 0) return null

  // Sub-tabs, as the brand site nests them: an explicit group, else its own name.
  const order: string[] = []
  const byGroup = new Map<string, AmenityLink[]>()
  for (const link of links) {
    const name = link.group?.trim() || link.name
    if (!byGroup.has(name)) {
      byGroup.set(name, [])
      order.push(name)
    }
    byGroup.get(name)!.push(link)
  }
  const groups = order.map((name) => ({ name, links: byGroup.get(name)! }))

  return (
    <details
      open={open}
      onToggle={(event) => onOpenChange(event.currentTarget.open)}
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
        <div className="elegant-scrollbar space-y-2 overflow-x-hidden overscroll-contain pr-1">
          {groups.map((group) => (
            <details key={group.name} open className="rounded-shared bg-black/5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2.5 text-sm font-semibold text-ink-950 [&::-webkit-details-marker]:hidden">
                <span className="flex items-center gap-2">
                  <Waves className="size-3.5 shrink-0 text-ink-950/70" />
                  <span className="translate-y-px">{group.name}</span>
                  <span className="rounded-full bg-white/70 px-1.5 text-[10px] font-bold leading-5 text-brand-500">
                    {group.links.length}
                  </span>
                </span>
                <ChevronDown className="size-4 shrink-0 transition-transform duration-200 group-open:rotate-180" />
              </summary>

              <div className="space-y-2 p-2">
                {group.links.map((link) => (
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
            </details>
          ))}
        </div>
      </div>
    </details>
  )
}

function TowerCard({
  selected,
  headline,
  address,
  onExplore,
  onClear,
}: {
  selected: Tower
  headline: string
  address: string
  onExplore: (tower: Tower) => void
  onClear: () => void
}) {
  return (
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
  )
}

export function BuildingPanel({
  project,
  selected,
  amenityLinks,
  onExplore,
  onAmenity,
  onClear,
  anchor,
  amenitiesOpen,
  onAmenitiesOpenChange,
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

  // Beside the tower on a wide screen; inside the sheet on a phone, where a
  // floating card beside a marker would cover the plan it points at.
  const [viewport, setViewport] = useState(() =>
    typeof window === "undefined" ? { width: 1440, height: 900 } : { width: window.innerWidth, height: window.innerHeight },
  )
  useEffect(() => {
    const onResize = () => setViewport({ width: window.innerWidth, height: window.innerHeight })
    window.addEventListener("resize", onResize)
    return () => window.removeEventListener("resize", onResize)
  }, [])

  const anchored = Boolean(selected && anchor && viewport.width >= 1024)
  // (Panel) → (Tower): the card sits between the plan's column and the tower,
  // clear of both. When that slot is too narrow it crosses to the tower's right
  // rather than covering the amenities panel or the tower itself.
  const panelRight = (viewport.width >= 1280 ? 40 : 24) + PANEL_WIDTH
  const spaceBetween = anchor ? anchor.left - ANCHOR_GAP - (panelRight + PANEL_GAP) : 0
  const spaceOnRight = anchor ? viewport.width - anchor.right - ANCHOR_GAP - 16 : 0
  const onRight = Boolean(anchor && spaceBetween < CARD_WIDTH && spaceOnRight >= CARD_WIDTH)
  const cardStyle = anchor
    ? {
        width: CARD_WIDTH,
        left: onRight ? anchor.right + ANCHOR_GAP : anchor.left - ANCHOR_GAP - CARD_WIDTH,
        top: Math.min(viewport.height - 120, Math.max(120, anchor.y)),
        transform: "translateY(-50%)",
      }
    : undefined

  return (
    <>
    {anchored && selected ? (
      <div
        className="pointer-events-auto fixed z-30 transition-[left,top] duration-150 ease-out"
        style={cardStyle}
        data-testid="tower-anchored-card"
      >
        <Pointer side={onRight ? "left" : "right"} />
        <TowerCard
          selected={selected}
          headline={headline}
          address={address}
          onExplore={onExplore}
          onClear={onClear}
        />
      </div>
    ) : null}
    <aside className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex justify-center px-3 pb-3 lg:left-0 lg:right-auto lg:top-24 lg:justify-start lg:px-6 lg:pb-0 xl:px-10">
      <div className="pointer-events-auto w-full lg:max-h-[calc(100dvh-7rem)] lg:w-[288px]">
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
          <AmenitiesPanel
            links={amenityLinks}
            onAmenity={onAmenity}
            open={amenitiesOpen}
            onOpenChange={onAmenitiesOpenChange}
          />

          {/* Wide screens only ever show the card beside the tower, never in the
              left dock: a card that moves between the two would flash. */}
          {selected && viewport.width < 1024 ? (
            <TowerCard
              selected={selected}
              headline={headline}
              address={address}
              onExplore={onExplore}
              onClear={onClear}
            />
          ) : null}
        </div>
      </div>
    </aside>
    </>
  )
}
