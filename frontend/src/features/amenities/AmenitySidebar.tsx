import { Link, useSearchParams } from 'react-router-dom'
import type { Amenity } from '../../data/types'
import { ArrowLeft, ArrowUpRight } from '../../components/ui/Icons'
import { cn } from '../../lib/cn'
import { langFrom, withLang } from '../../lib/projectRoutes'

type AmenitySidebarProps = {
  towerId: string
  currentId: string
  amenities: readonly Amenity[]
  onSelect: (amenity: Amenity) => void
  /** Plays the amenity → tower clip; falls back to a plain link when not given. */
  onBackToTower?: () => void
  canTour: boolean
}

function AmenityRow({ amenity, active, onSelect }: { amenity: Amenity; active: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={active}
      className={cn(
        'group flex w-[190px] shrink-0 items-center gap-3 rounded-2xl border p-2 text-left transition-all duration-200 sm:w-full',
        active
          ? 'border-brand-400 bg-brand-500/12'
          : 'border-white/10 bg-white/4 hover:border-white/25 hover:bg-white/8',
      )}
    >
      <span className="relative h-14 w-16 shrink-0 overflow-hidden rounded-xl bg-ink-800">
        <img
          src={amenity.thumbnail}
          alt=""
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        {amenity.category === 'exterior' ? (
          <span className="absolute right-1 top-1 rounded-full bg-ink-950/65 px-1.5 py-0.5 text-[0.45rem] font-semibold tracking-[0.08em] text-white backdrop-blur-sm">
            360°
          </span>
        ) : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[0.76rem] font-medium text-bone-50">{amenity.name}</span>
        <span className="mt-0.5 block truncate text-[0.55rem] uppercase tracking-[0.12em] text-bone-500">
          {amenity.category === 'interior' ? 'Virtual tour' : 'Exterior'}
        </span>
      </span>
      <ArrowUpRight className={cn('mr-1 h-3.5 w-3.5 shrink-0', active ? 'text-brand-400' : 'text-bone-500')} />
    </button>
  )
}

export function AmenitySidebar({ towerId, currentId, amenities, onSelect, onBackToTower, canTour }: AmenitySidebarProps) {
  const [searchParams] = useSearchParams()
  const lang = langFrom(searchParams)
  const exterior = amenities.filter((amenity) => amenity.category === 'exterior')
  const interior = amenities.filter((amenity) => amenity.category === 'interior')

  return (
    <>
      <aside className="pointer-events-none absolute left-6 top-28 z-30 hidden w-[268px] lg:block xl:left-10">
        <div className="pointer-events-auto rounded-[1.5rem] border border-white/12 bg-ink-950/68 p-4 shadow-2xl backdrop-blur-2xl">
          <div className="flex items-center justify-between">
            {onBackToTower ? (
              <button
                type="button"
                onClick={onBackToTower}
                className="inline-flex items-center gap-2 text-[0.6rem] font-semibold uppercase tracking-[0.16em] text-bone-300 transition-colors hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Tower
              </button>
            ) : (
              <Link
                to={withLang(`/towers/${towerId}`, lang)}
                className="inline-flex items-center gap-2 text-[0.6rem] font-semibold uppercase tracking-[0.16em] text-bone-300 transition-colors hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Tower
              </Link>
            )}
            <span className="text-[0.55rem] uppercase tracking-[0.14em] text-bone-500">Amenities</span>
          </div>

          <div className="mt-5">
            <p className="eyebrow">Exterior</p>
            <div className="mt-2 space-y-1.5">
              {exterior.map((amenity) => (
                <AmenityRow
                  key={amenity.id}
                  amenity={amenity}
                  active={amenity.id === currentId}
                  onSelect={() => onSelect(amenity)}
                />
              ))}
            </div>
          </div>

          {canTour ? (
            <div className="mt-5 border-t border-white/10 pt-4">
              <p className="eyebrow">Interior</p>
              <div className="mt-2 space-y-1.5">
                {interior.map((amenity) => (
                  <AmenityRow
                    key={amenity.id}
                    amenity={amenity}
                    active={amenity.id === currentId}
                    onSelect={() => onSelect(amenity)}
                  />
                ))}
              </div>
            </div>
          ) : null}

          <p className="mt-4 text-[0.58rem] leading-5 text-bone-500">
            Use the hotspots inside the panorama, or the list above, to move between exterior scenes.
          </p>
        </div>
      </aside>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 lg:hidden">
        <div className="pointer-events-auto flex gap-2 overflow-x-auto border-t border-white/10 bg-ink-950/72 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur-2xl">
          <Link
            to={withLang(`/towers/${towerId}`, lang)}
            className="grid h-[72px] w-[66px] shrink-0 place-items-center rounded-2xl border border-white/12 bg-white/4 text-[0.55rem] font-semibold uppercase tracking-[0.1em] text-bone-200"
          >
            <ArrowLeft className="mb-1 h-4 w-4" />
            Tower
          </Link>
          {amenities.map((amenity) => (
            <button
              key={amenity.id}
              type="button"
              onClick={() => onSelect(amenity)}
              aria-pressed={amenity.id === currentId}
              className={cn(
                'relative h-[72px] w-[112px] shrink-0 overflow-hidden rounded-2xl border-2 text-left transition-colors',
                amenity.id === currentId ? 'border-brand-400' : 'border-transparent',
              )}
            >
              <img src={amenity.thumbnail} alt="" className="h-full w-full object-cover" />
              <span className="absolute inset-0 bg-gradient-to-t from-ink-950/85 to-transparent" />
              <span className="absolute inset-x-2 bottom-1.5 line-clamp-2 text-[0.6rem] font-medium leading-3 text-white">
                {amenity.name}
              </span>
            </button>
          ))}
        </div>
      </div>
    </>
  )
}
