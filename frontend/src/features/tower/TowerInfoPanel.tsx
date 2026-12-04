import type { Amenity, Project, Tower, Unit } from '../../data/types'
import { ArrowLeft, ArrowRight, ArrowUpRight, MapIcon } from '../../components/ui/Icons'
import { Button } from '../../components/ui/Button'

type TowerInfoPanelProps = {
  project: Project
  tower: Tower
  /** Published units of this tower, ordered by floor. */
  units: readonly Unit[]
  /** Exterior amenities available to this tower, tower-specific ones first. */
  amenities: readonly Amenity[]
  onBack: () => void
  onAmenity: (amenity: Amenity) => void
  onUnit: (unit: Unit) => void
}

/** "2BR Type 1A · F15", falling back to the unit code when no type is set. */
function unitLabel(unit: Unit): string {
  return [unit.type || unit.code, unit.floor].filter(Boolean).join(' · ')
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[0.55rem] font-semibold uppercase tracking-[0.18em] text-bone-500">{label}</p>
      <p className="mt-1 text-base font-medium text-bone-50">{value}</p>
    </div>
  )
}

export function TowerInfoPanel({ project, tower, units, amenities, onBack, onAmenity, onUnit }: TowerInfoPanelProps) {
  return (
    <section className="panel-scroll pointer-events-auto absolute inset-x-0 bottom-0 z-30 max-h-[58dvh] overflow-y-auto rounded-t-[1.75rem] border border-white/12 bg-ink-950/72 p-5 shadow-[0_30px_80px_rgba(0,0,0,0.45)] backdrop-blur-2xl sm:inset-y-0 sm:left-0 sm:right-auto sm:my-auto sm:ml-6 sm:max-h-[calc(100dvh-10rem)] sm:w-[390px] sm:rounded-[1.75rem] sm:p-7 lg:ml-10">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-bone-300 transition-colors hover:text-white"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Master plan
      </button>

      <p className="eyebrow mt-6">Tower view</p>
      <h1 className="mt-2 text-4xl font-medium tracking-[-0.045em] text-white">{tower.name}</h1>
      <p className="mt-2 text-sm text-bone-300">
        {project.name} · {project.location}
      </p>

      <div className="mt-6 grid grid-cols-3 gap-4 border-y border-white/10 py-4">
        <Metric label="Floors" value={String(tower.floors)} />
        <Metric label="Available" value={tower.availableUnits ? String(tower.availableUnits) : 'On request'} />
        <Metric label="Handover" value={tower.handover} />
      </div>

      <p className="mt-4 text-[0.82rem] leading-6 text-bone-200">{tower.description}</p>

      {tower.placeholder ? (
        <p className="mt-3 rounded-xl border border-amber-200/20 bg-amber-200/5 px-3 py-2 text-[0.66rem] leading-5 text-amber-100/80">
          Pilot placeholder. Replace this tower’s name, floor count and views in the CMS.
        </p>
      ) : null}

      <div className="mt-6 flex flex-col gap-2">
        {units.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-white/4 px-4 py-3 text-[0.72rem] leading-5 text-bone-300">
            Interior tour is not configured for this tower yet. Add a unit to this tower in the CMS to enable it.
          </div>
        ) : (
          <>
            <p className="eyebrow">
              {units.length === 1 ? 'Residence' : `Residences · ${units.length}`}
            </p>
            {units.map((unit, index) =>
              index === 0 ? (
                <Button key={unit.id} size="lg" onClick={() => onUnit(unit)} className="w-full justify-between">
                  Explore {unitLabel(unit)}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button
                  key={unit.id}
                  variant="secondary"
                  size="md"
                  onClick={() => onUnit(unit)}
                  className="w-full justify-between"
                >
                  Explore {unitLabel(unit)}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ),
            )}
          </>
        )}
        {amenities.map((amenity, index) =>
          index === 0 ? (
            <Button
              key={amenity.id}
              variant="secondary"
              size="md"
              onClick={() => onAmenity(amenity)}
              className="w-full justify-between"
            >
              <span className="flex items-center gap-2">
                <MapIcon className="h-4 w-4" />
                {amenity.name} in 360°
              </span>
              <ArrowUpRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              key={amenity.id}
              variant="ghost"
              size="sm"
              onClick={() => onAmenity(amenity)}
              className="w-full justify-between px-1"
            >
              <span>{amenity.name} in 360°</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          ),
        )}
      </div>

      <div className="mt-6 flex items-center justify-between gap-3 border-t border-white/10 pt-4 text-[0.56rem] uppercase tracking-[0.16em] text-bone-500">
        <span>{tower.code}</span>
        <span className="flex items-center gap-1.5">
          <span className="h-1 w-1 rounded-full bg-brand-400" />
          Exterior view
        </span>
      </div>
    </section>
  )
}
