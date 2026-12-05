import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { findSceneRoom } from '../../data/unit'
import type { Scene, Unit, UnitStatus } from '../../data/types'
import { ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, Help, MapIcon } from '../../components/ui/Icons'
import { Button } from '../../components/ui/Button'
import { cn } from '../../lib/cn'
import { langFrom, withLang } from '../../lib/projectRoutes'

type UnitInfoPanelProps = {
  unit: Unit
  scene: Scene
  onRoomSelect: (sceneId: string) => void
  onSceneSelect: (sceneId: string) => void
  onOpenPlan: () => void
  onHelp: () => void
}

const STATUS_STYLES: Record<UnitStatus, { label: string; className: string }> = {
  available: { label: 'Available', className: 'border-emerald-400/30 bg-emerald-500/12 text-emerald-200' },
  reserved: { label: 'Reserved', className: 'border-amber-300/30 bg-amber-400/12 text-amber-100' },
  sold: { label: 'Sold', className: 'border-white/20 bg-white/8 text-bone-200' },
  coming_soon: { label: 'Coming soon', className: 'border-sky-300/30 bg-sky-400/12 text-sky-100' },
}

function formatPrice(price: number | null, currency: string): string {
  if (price === null || !Number.isFinite(price)) return 'Price on request'
  return new Intl.NumberFormat('en-AE', {
    style: 'currency',
    currency: currency || 'AED',
    maximumFractionDigits: 0,
  }).format(price)
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[0.54rem] font-semibold uppercase tracking-[0.18em] text-bone-500">{label}</p>
      <p className="mt-0.5 text-sm font-medium text-bone-50">{value}</p>
    </div>
  )
}

export function UnitInfoPanel({ unit, scene, onRoomSelect, onSceneSelect, onOpenPlan, onHelp }: UnitInfoPanelProps) {
  const [searchParams] = useSearchParams()
  const lang = langFrom(searchParams)
  const [open, setOpen] = useState(() => (typeof window === 'undefined' ? true : window.innerWidth >= 640))
  // A unit can exist without rooms yet (Rooms is optional in the CMS), so the
  // panel must survive an empty room list instead of blanking the page.
  const currentRoom = findSceneRoom(unit, scene)
  // The tour payload already includes every scene a room points at, so the room
  // list is the source of truth for the "views in this room" thumbnails.
  const roomScenes = currentRoom?.sceneIds ?? []

  return (
    <section
      className={cn(
        'pointer-events-auto absolute inset-x-0 bottom-0 z-30 rounded-t-[1.75rem] border border-white/12 bg-ink-950/76 shadow-[0_30px_80px_rgba(0,0,0,0.5)] backdrop-blur-2xl',
        'sm:inset-x-auto sm:bottom-auto sm:left-0 sm:right-auto sm:top-1/2 sm:ml-6 sm:-translate-y-1/2 sm:rounded-[1.75rem] lg:ml-10',
        open ? 'sm:w-[385px] sm:max-h-[calc(100dvh-10rem)]' : 'sm:w-auto',
      )}
    >
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-4 px-5 pb-3 pt-4 text-left sm:hidden"
        aria-expanded={open}
        aria-controls="unit-info-panel"
      >
        <span>
          <span className="block text-[0.55rem] font-semibold uppercase tracking-[0.2em] text-brand-400">
            {unit.type}
          </span>
          <span className="mt-0.5 block text-lg font-medium tracking-tight text-white">{scene.title}</span>
        </span>
        <ChevronDown className={cn('h-4 w-4 text-bone-300 transition-transform', open ? 'rotate-180' : '')} />
      </button>

      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={false}
          aria-controls="unit-info-panel"
          aria-label="Expand unit information"
          className="hidden w-full items-center gap-2.5 rounded-[1.75rem] px-4 py-3 text-left transition-colors hover:bg-white/6 sm:flex"
        >
          <ChevronRight className="h-4 w-4 shrink-0 text-bone-300" />
          <span className="text-sm font-medium whitespace-nowrap text-white">{unit.code}</span>
          <span className="truncate text-[0.56rem] font-semibold uppercase tracking-[0.16em] text-bone-500">
            {scene.title}
          </span>
        </button>
      ) : null}

      <div
        id="unit-info-panel"
        className={cn(
          'panel-scroll max-h-[48dvh] overflow-y-auto px-5 pb-5 sm:max-h-[calc(100dvh-10rem)] sm:p-3',
          open ? 'block' : 'hidden',
        )}
      >
        <Link
          to={withLang(`/towers/${unit.towerId}`, lang)}
          className="inline-flex items-center gap-2 text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-bone-300 transition-colors hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Tower view
        </Link>

        <div className="mt-4 sm:mt-6">
          <p className="eyebrow">Unit information</p>
          <p className="mt-2 text-[0.62rem] font-semibold uppercase tracking-[0.18em] text-brand-400">{unit.type}</p>
          <h1 className="mt-1 text-3xl font-medium tracking-[-0.045em] text-white">{unit.code}</h1>
          <p className="mt-1.5 text-sm text-bone-300">The Artery · Floor {unit.floor}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <p className="text-xl font-medium tracking-[-0.03em] text-white">
              {formatPrice(unit.price, unit.currency)}
            </p>
            <span
              className={cn(
                'rounded-full border px-2.5 py-1 text-[0.58rem] font-semibold uppercase tracking-[0.14em]',
                STATUS_STYLES[unit.status].className,
              )}
            >
              {STATUS_STYLES[unit.status].label}
            </span>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-4 gap-3 border-y border-white/10 py-4">
          <Metric label="Floor" value={unit.floor} />
          <Metric label="Beds" value={String(unit.bedrooms)} />
          <Metric label="Baths" value={String(unit.bathrooms)} />
          <Metric label="Parking" value={String(unit.parking)} />
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3">
          <Metric label="Saleable" value={`${unit.areas.saleable} m²`} />
          <Metric label="Balcony" value={`${unit.areas.balcony} m²`} />
          <Metric label="Total BUA" value={`${unit.areas.total} m²`} />
        </div>

        <div className="mt-5">
          <p className="text-[0.54rem] font-semibold uppercase tracking-[0.18em] text-bone-500">View</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {unit.views.map((view) => (
              <span key={view} className="rounded-full border border-white/14 px-2.5 py-1 text-[0.6rem] text-bone-200">
                {view}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between">
          <p className="eyebrow">Apartment navigator</p>
          <span className="text-[0.56rem] uppercase tracking-[0.14em] text-bone-500">{unit.rooms.length} rooms</span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-1.5">
          {unit.rooms.map((room) => {
            const active = room.id === currentRoom?.id
            const empty = room.sceneIds.length === 0
            return (
              <button
                key={room.id}
                type="button"
                onClick={() => onRoomSelect(room.sceneIds[0])}
                aria-pressed={active}
                disabled={empty}
                title={empty ? 'No 360° scene is attached to this room yet' : undefined}
                className={cn(
                  'flex items-center justify-between rounded-xl border px-3 py-2.5 text-left text-[0.72rem] font-medium transition-colors',
                  active
                    ? 'border-brand-400 bg-brand-500 text-white'
                    : 'border-white/10 bg-white/3 text-bone-200 hover:border-white/25 hover:bg-white/8 hover:text-white',
                  empty && 'cursor-not-allowed opacity-45 hover:border-white/10 hover:bg-white/3 hover:text-bone-200',
                )}
              >
                <span>{room.label}</span>
                <span className={cn('text-[0.55rem]', active ? 'text-white/70' : 'text-bone-500')}>
                  {room.sceneIds.length}
                </span>
              </button>
            )
          })}
        </div>

        {roomScenes.length > 1 ? (
          <div className="mt-4">
            <p className="text-[0.54rem] font-semibold uppercase tracking-[0.18em] text-bone-500">
              Views in {currentRoom?.shortLabel}
            </p>
            <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
              {roomScenes.map((sceneId, index) => {
                const active = scene.id === sceneId
                return (
                  <button
                    key={sceneId}
                    type="button"
                    onClick={() => onSceneSelect(sceneId)}
                    className={cn(
                      'relative h-14 w-24 shrink-0 overflow-hidden rounded-lg border-2 transition-colors',
                      active ? 'border-brand-400' : 'border-transparent opacity-70 hover:opacity-100',
                    )}
                    aria-label={`View ${index + 1}`}
                  >
                    <img src={`/media/panoramas/${sceneId}-1024.webp`} alt="" className="h-full w-full object-cover" />
                    <span className="absolute bottom-1 left-1 rounded bg-ink-950/70 px-1 text-[0.5rem] text-white">
                      {index + 1}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        ) : null}

        <div className="mt-5 flex gap-2">
          <Button variant="secondary" size="md" className="flex-1 justify-between" onClick={onOpenPlan}>
            <span className="flex items-center gap-2">
              <MapIcon className="h-4 w-4" />
              Floor plan
            </span>
          </Button>
          <Button variant="icon" size="md" onClick={onHelp} aria-label="How to navigate" title="How to navigate">
            <Help className="h-4 w-4" />
          </Button>
        </div>

        <p className="mt-4 text-[0.6rem] leading-5 text-bone-500">{scene.caption}</p>
      </div>

      {open ? (
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Collapse unit information"
          aria-expanded={true}
          aria-controls="unit-info-panel"
          className="absolute right-3 top-4 hidden h-8 w-8 items-center justify-center rounded-full border border-white/12 bg-ink-950/60 text-bone-200 transition-colors hover:border-white/30 hover:bg-ink-950/80 hover:text-white sm:flex"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      ) : null}
    </section>
  )
}
