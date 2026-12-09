import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { Waves } from '../components/ui/Icons'
import { cn } from '../lib/cn'
import {
  listCollection,
  resolveMediaUrl,
  updateRecord,
} from '../lib/adminApi'
import { LoadingScreen } from '../components/ui/Feedback'
import { Notice, Panel, inputClass, labelClass } from './ui'

type Point = [number, number]

type TowerRecord = {
  id: string
  name: string
  code: string
  hotspot: Point[] | null
  overlay: { path: string; viewBox: string; x: number; y: number; width: number; height: number } | null
}

type AmenityRecord = {
  id: string
  name: string
  group: string | null
  hotspot: { x: number; y: number; label?: string } | null
  thumbnail: string
}

type Selection =
  | { kind: 'tower'; id: string }
  | { kind: 'amenity'; id: string }
  | null

const clampPercent = (value: number) => Math.min(100, Math.max(0, value))
const round = (value: number) => Math.round(value * 10) / 10

/** Towers are stored as fractions of the plan (0..1); the map works in percent. */
const towerPoints = (tower: TowerRecord): Point[] =>
  (tower.hotspot ?? []).map(([x, y]) => [x * 100, y * 100])

/**
 * One screen for every marker on the project's aerial: tower footprints and the
 * points that enter an amenity 360°. Dragging writes to the record that owns the
 * coordinate — nothing is duplicated onto the project.
 */
export function PlanMapPage() {
  const [projects, setProjects] = useState<Array<{ id: string; name: string; slug: string }> | null>(null)
  const [projectId, setProjectId] = useState('')
  const [image, setImage] = useState('')
  const [towers, setTowers] = useState<TowerRecord[]>([])
  const [amenities, setAmenities] = useState<AmenityRecord[]>([])
  const [selection, setSelection] = useState<Selection>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')
  const surfaceRef = useRef<HTMLDivElement | null>(null)
  // Pointer handlers outlive the render that attached them, so the drop reads the
  // latest coordinates from refs rather than from the closure.
  const towersRef = useRef<TowerRecord[]>([])
  const amenitiesRef = useRef<AmenityRecord[]>([])
  towersRef.current = towers
  amenitiesRef.current = amenities
  const drag = useRef<{ kind: 'tower' | 'amenity'; id: string; start: Point; origin: Point[] | Point } | null>(null)

  useEffect(() => {
    listCollection('Project', { limit: 100 })
      .then((result) => {
        const items = result.items as Array<{ id: string; name: string; slug: string }>
        setProjects(items)
        // Open the pilot project unless the editor has another one in mind.
        const preferred = items.find((item) => item.slug === 'makers-district') ?? items[0]
        if (preferred) setProjectId(preferred.id)
      })
      .catch((cause: unknown) => {
        setError(cause instanceof Error ? cause.message : 'Could not load projects')
        setLoading(false)
      })
  }, [])

  useEffect(() => {
    if (!projectId) return
    setLoading(true)
    setError('')
    Promise.all([
      listCollection('Masterplan', { limit: 50 }),
      listCollection('Tower', { limit: 200 }),
      listCollection('Amenity', { limit: 200 }),
    ])
      .then(([masterplans, towerList, amenityList]) => {
        const masterplan = (
          masterplans.items as Array<{ projectId: string; image: string; published: boolean }>
        ).find((item) => item.projectId === projectId)
        setImage(masterplan?.image ?? '')
        setTowers(
          (towerList.items as Array<TowerRecord & { projectId: string }>).filter(
            (tower) => tower.projectId === projectId,
          ),
        )
        setAmenities(
          (amenityList.items as Array<AmenityRecord & { projectId: string }>).filter(
            (amenity) => amenity.projectId === projectId && amenity.hotspot !== null,
          ),
        )
      })
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Could not load the plan'))
      .finally(() => setLoading(false))
  }, [projectId])

  const pointFromEvent = useCallback((event: { clientX: number; clientY: number }): Point | null => {
    const surface = surfaceRef.current
    if (!surface) return null
    const rect = surface.getBoundingClientRect()
    return [
      clampPercent(((event.clientX - rect.left) / rect.width) * 100),
      clampPercent(((event.clientY - rect.top) / rect.height) * 100),
    ]
  }, [])

  const startDrag = (
    event: ReactPointerEvent,
    kind: 'tower' | 'amenity',
    id: string,
    origin: Point[] | Point,
  ) => {
    const start = pointFromEvent(event)
    if (!start) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { kind, id, start, origin }
    setSelection(kind === 'tower' ? { kind, id } : { kind, id })
    setSaved('')
  }

  const moveDrag = (event: ReactPointerEvent) => {
    const state = drag.current
    if (!state) return
    const point = pointFromEvent(event)
    if (!point) return
    const dx = point[0] - state.start[0]
    const dy = point[1] - state.start[1]

    if (state.kind === 'tower') {
      const origin = state.origin as Point[]
      const moved = origin.map(([x, y]) => [clampPercent(x + dx), clampPercent(y + dy)] as Point)
      setTowers((current) =>
        current.map((tower) =>
          tower.id === state.id
            ? { ...tower, hotspot: moved.map(([x, y]) => [x / 100, y / 100] as Point) }
            : tower,
        ),
      )
      return
    }

    const origin = state.origin as Point
    setAmenities((current) =>
      current.map((amenity) =>
        amenity.id === state.id
          ? {
              ...amenity,
              hotspot: {
                ...amenity.hotspot!,
                x: round(clampPercent(origin[0] + dx)),
                y: round(clampPercent(origin[1] + dy)),
              },
            }
          : amenity,
      ),
    )
  }

  const endDrag = useCallback(() => {
    const state = drag.current
    drag.current = null
    if (!state) return
    setSaved('')

    if (state.kind === 'tower') {
      const tower = towersRef.current.find((item) => item.id === state.id)
      if (!tower) return
      void save('Tower', tower.id, { hotspot: tower.hotspot })
      return
    }
    const amenity = amenitiesRef.current.find((item) => item.id === state.id)
    if (!amenity) return
    void save('Amenity', amenity.id, { hotspot: amenity.hotspot, group: amenity.group })
  }, [])

  const save = async (collection: string, id: string, item: Record<string, unknown>) => {
    try {
      await updateRecord(collection, id, item)
      setSaved(`${collection === 'Tower' ? 'Tower footprint' : 'Amenity point'} saved`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save')
    }
  }

  const selectedTower = selection?.kind === 'tower' ? towers.find((t) => t.id === selection.id) : null
  const selectedAmenity =
    selection?.kind === 'amenity' ? amenities.find((a) => a.id === selection.id) : null

  const selectedImage = useMemo(() => resolveMediaUrl(image), [image])

  if (loading && !projects) return <LoadingScreen label="Loading the plan" />

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-white">Plan map</h1>
          <p className="mt-1 max-w-xl text-xs leading-5 text-bone-400">
            Every marker on the project’s aerial: drag a tower footprint or an amenity point, and the
            record that owns it is updated. Amenity points are the labelled pins visitors click to enter a
            360° from the plan.
          </p>
        </div>
        <label className="text-xs text-bone-400">
          <span className={labelClass}>Project</span>
          <select
            value={projectId}
            onChange={(event) => setProjectId(event.target.value)}
            className={cn('mt-1', inputClass)}
          >
            {(projects ?? []).map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        </label>
      </header>

      {error ? <Notice>{error}</Notice> : null}
      {saved ? <Notice tone="success">{saved}</Notice> : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <Panel title="Markers" description="Drag to place. Grid is 1% of the image.">
          {selectedImage ? (
            <div
              ref={surfaceRef}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              className="relative w-full touch-none select-none overflow-hidden rounded-xl border border-white/10"
            >
              <img src={selectedImage} alt="Project aerial" className="block w-full" draggable={false} />

              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full">
                {towers.map((tower) => {
                  const points = towerPoints(tower)
                  if (points.length < 3) return null
                  const active = selection?.kind === 'tower' && selection.id === tower.id
                  return (
                    <polygon
                      key={tower.id}
                      points={points.map(([x, y]) => `${x},${y}`).join(' ')}
                      fill={active ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.12)'}
                      stroke={active ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.55)'}
                      strokeWidth={active ? 0.5 : 0.3}
                      className="cursor-move"
                      onPointerDown={(event) =>
                        startDrag(
                          event,
                          'tower',
                          tower.id,
                          points,
                        )
                      }
                    />
                  )
                })}
              </svg>

              {amenities.map((amenity) => {
                const point = amenity.hotspot!
                const active = selection?.kind === 'amenity' && selection.id === amenity.id
                return (
                  <button
                    key={amenity.id}
                    type="button"
                    onPointerDown={(event) =>
                      startDrag(event, 'amenity', amenity.id, [point.x, point.y])
                    }
                    aria-label={`Move ${amenity.name} point`}
                    data-testid="amenity-pin"
                    className={cn(
                      'absolute flex -translate-x-1/2 -translate-y-1/2 cursor-move items-center gap-1.5',
                      active ? 'z-10' : 'z-[5]',
                    )}
                    style={{ left: `${point.x}%`, top: `${point.y}%` }}
                  >
                    <span
                      className={cn(
                        'grid size-5 place-items-center rounded-full border shadow',
                        active
                          ? 'border-white bg-white text-brand-500'
                          : 'border-white/70 bg-white/85 text-brand-500',
                      )}
                    >
                      <Waves className="size-2.5" />
                    </span>
                    <span className="whitespace-nowrap rounded-full bg-white/85 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] text-ink-950 shadow">
                      {amenity.hotspot?.label || amenity.name}
                    </span>
                  </button>
                )
              })}
            </div>
          ) : (
            <p className="text-xs text-bone-400">
              This project has no master plan image yet. Add one under Masterplan first.
            </p>
          )}
        </Panel>

        <div className="space-y-4">
          <Panel title="Towers" description="Footprints on the plan">
            <ul className="space-y-1 text-xs">
              {towers.map((tower) => (
                <li key={tower.id}>
                  <button
                    type="button"
                    onClick={() => setSelection({ kind: 'tower', id: tower.id })}
                    className={cn(
                      'flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left',
                      selection?.kind === 'tower' && selection.id === tower.id
                        ? 'bg-white/10 text-white'
                        : 'text-bone-300 hover:bg-white/5',
                    )}
                  >
                    <span className="truncate">{tower.name}</span>
                    <span className="text-[0.6rem] uppercase tracking-[0.12em] text-bone-500">
                      {tower.hotspot?.length ?? 0} pts
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Amenity points" description="Where a 360° sits on the plan">
            {amenities.length === 0 ? (
              <p className="text-xs text-bone-400">
                No amenity has a point yet. Set one on the amenity record, then drag it here.
              </p>
            ) : (
              <ul className="space-y-1 text-xs">
                {amenities.map((amenity) => (
                  <li key={amenity.id}>
                    <button
                      type="button"
                      onClick={() => setSelection({ kind: 'amenity', id: amenity.id })}
                      className={cn(
                        'flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left',
                        selection?.kind === 'amenity' && selection.id === amenity.id
                          ? 'bg-white/10 text-white'
                          : 'text-bone-300 hover:bg-white/5',
                      )}
                    >
                      <span className="truncate">{amenity.name}</span>
                      <span className="text-[0.6rem] text-bone-500">
                        {amenity.hotspot?.x}% / {amenity.hotspot?.y}%
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {selectedAmenity ? (
            <Panel title="Selected point" description="Shown on the plan and in the panel">
              <label className="text-xs text-bone-400">
                <span className={labelClass}>Label</span>
                <input
                  value={selectedAmenity.hotspot?.label ?? ''}
                  placeholder={selectedAmenity.name}
                  onChange={(event) => {
                    const value = event.target.value
                    setAmenities((current) =>
                      current.map((amenity) =>
                        amenity.id === selectedAmenity.id
                          ? {
                              ...amenity,
                              hotspot: { ...amenity.hotspot!, label: value || undefined },
                            }
                          : amenity,
                      ),
                    )
                  }}
                  className={cn('mt-1', inputClass)}
                />
              </label>
              <label className="mt-3 block text-xs text-bone-400">
                <span className={labelClass}>Group</span>
                <input
                  value={selectedAmenity.group ?? ''}
                  placeholder="Promenade"
                  onChange={(event) => {
                    const value = event.target.value
                    setAmenities((current) =>
                      current.map((amenity) =>
                        amenity.id === selectedAmenity.id
                          ? { ...amenity, group: value || null }
                          : amenity,
                      ),
                    )
                  }}
                  className={cn('mt-1', inputClass)}
                />
              </label>
              <div className="mt-3 flex items-center gap-2">
                <Button
                  size="sm"
                  onClick={() =>
                    void save('Amenity', selectedAmenity.id, {
                      hotspot: selectedAmenity.hotspot,
                      group: selectedAmenity.group,
                    })
                  }
                >
                  Save point
                </Button>
                <Link
                  to={`/admin/amenity/${selectedAmenity.id}`}
                  className="text-xs text-bone-400 underline underline-offset-4 hover:text-white"
                >
                  Open record
                </Link>
              </div>
            </Panel>
          ) : null}

          {selectedTower ? (
            <Panel title="Selected tower" description="Drag the footprint above">
              <div className="flex items-center gap-2">
                <Button size="sm" onClick={() => void save('Tower', selectedTower.id, { hotspot: selectedTower.hotspot })}>
                  Save footprint
                </Button>
                <Link
                  to={`/admin/tower/${selectedTower.id}`}
                  className="text-xs text-bone-400 underline underline-offset-4 hover:text-white"
                >
                  Open record
                </Link>
              </div>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  )
}
