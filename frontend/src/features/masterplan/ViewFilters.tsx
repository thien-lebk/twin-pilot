import type { ViewFilterOption, ViewTag } from '../../data/types'
import { Chip } from '../../components/ui/Chip'

type FilterId = 'all' | ViewTag

type ViewFiltersProps = {
  active: FilterId
  filters: readonly ViewFilterOption[]
  onChange: (filter: FilterId) => void
}

export function ViewFilters({ active, filters, onChange }: ViewFiltersProps) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 hidden pb-7 lg:block">
      <div className="mx-auto flex max-w-[1800px] items-end justify-between gap-6 px-8 lg:px-12">
        <div className="pointer-events-auto">
          <p className="mb-2.5 text-[0.56rem] font-semibold uppercase tracking-[0.22em] text-bone-300/80">
            Filter by view
          </p>
          <div className="flex flex-wrap gap-1.5">
            {filters.map((filter) => (
              <Chip key={filter.id} active={active === filter.id} onClick={() => onChange(filter.id)}>
                {filter.label}
              </Chip>
            ))}
          </div>
        </div>

        <div className="pointer-events-none flex items-center gap-5 pb-1 text-[0.6rem] uppercase tracking-[0.18em] text-bone-300/80">
          <span className="flex items-center gap-2">
            <span className="h-1 w-1 rounded-full bg-brand-400" />
            Select a tower
          </span>
          <span className="hidden items-center gap-2 lg:flex">
            <span className="h-1 w-1 rounded-full bg-white/40" />
            Promenade and pool in 360°
          </span>
        </div>
      </div>
    </div>
  )
}
