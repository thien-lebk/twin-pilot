import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import type { FrameSequenceManifest } from '../data/types'
import { ClipPreview } from './ClipPreview'
import { cn } from '../lib/cn'
import { ErrorState, LoadingScreen } from '../components/ui/Feedback'
import {
  createRecord,
  deleteRecord,
  getRecord,
  listCollection,
  options as fetchOptions,
  publishRecord,
  resolveMediaUrl,
  updateRecord,
  type AdminField,
} from '../lib/adminApi'
import { useCollection } from './auth'
import { RoomHotspotEditor } from './editors/RoomHotspotEditor'
import { SceneHotspotEditor } from './editors/SceneHotspotEditor'
import { SceneViewEditor } from './editors/SceneViewEditor'
import { TowerOverlayEditor, type TowerOverlay } from './editors/TowerOverlayEditor'
import { MediaPicker } from './MediaPicker'
import type { SceneView } from '../data/types'
import { Notice, Panel, humanize, inputClass, labelClass, textareaClass } from './ui'

type Option = { value: string; label: string }

const IMAGE_PATTERN = /\.(png|jpe?g|webp|avif|gif|svg)$/i
const LONG_TEXT_FIELDS = ['description', 'caption', 'message', 'note', 'enquiryConsent', 'alt']
const MEDIA_FIELDS = ['heroImage', 'image', 'src', 'preview', 'thumbnail', 'poster', 'planImage', 'videoBase', 'video']

// Legacy fields that stay in the schema (the master plan falls back to them)
// but are no longer edited by hand: the tower outline is drawn with `overlay`.
const HIDDEN_FIELDS: Record<string, string[]> = {
  Tower: ['hotspot'],
  Unit: ['unitTypeId'],
  // Authored with the panorama editor instead of raw number inputs, plus a
  // legacy room hint: rooms are resolved from the room's own scene list.
  Scene: ['defaultYaw', 'defaultPitch', 'defaultZoom', 'roomId'],
}
// Columns kept for a later phase (Arabic copy, per-record SEO) and not yet read
// by the site, so they stay out of every form instead of showing as raw JSON.
const HIDDEN_EVERYWHERE = ['translations', 'seo']
const CREATE_DEFAULTS: Record<string, unknown> = { hotspot: [] }

function isMediaField(field: AdminField): boolean {
  return MEDIA_FIELDS.includes(field.name) && field.type === 'String'
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

function looksLikeImage(value: unknown): value is string {
  return typeof value === 'string' && (value.startsWith('/') || value.startsWith('http')) && IMAGE_PATTERN.test(value)
}

// A field can be technically valid and still break a journey. The return clip is
// the one that keeps being bound to a single 360°: every other view then goes
// back to the master plan without a film.
function fieldHint(collection: string, fieldName: string, values: Record<string, unknown>): string | null {
  if (collection === 'TransitionClip' && fieldName === 'videoBase') {
    return 'Upload a video here and it is split into frames in your browser — the frames are the clip, so this stays empty afterwards.'
  }
  if (collection !== 'TransitionClip' || fieldName !== 'amenityId') return null
  if (String(values.fromView) !== 'amenity' || String(values.toView) !== 'masterplan') return null
  if (!values.amenityId) return null
  return 'Bound to one 360°: every other exterior view will return to the master plan without a clip. Leave empty to cover them all.'
}

function RelationSelect({ field, value, onChange, disabled }: {
  field: AdminField
  value: unknown
  onChange: (value: unknown) => void
  disabled?: boolean
}) {
  const [options, setOptions] = useState<Option[]>([])
  useEffect(() => {
    if (!field.relation) return
    fetchOptions(field.relation).then((result) => setOptions(result.options)).catch(() => setOptions([]))
  }, [field.relation])

  return (
    <select
      value={value === null || value === undefined ? '' : String(value)}
      onChange={(event) => onChange(event.target.value || null)}
      disabled={disabled}
      className={`mt-2 ${inputClass}`}
    >
      <option value="">— Select —</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>{option.label}</option>
      ))}
    </select>
  )
}

function toSelected(value: unknown): string[] {
  const parsed = typeof value === 'string'
    ? (() => {
        try {
          return JSON.parse(value)
        } catch {
          return []
        }
      })()
    : value
  return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : []
}

// JSON columns that hold a list of strings are picked, not typed. Options come
// from the catalogue or from another collection, and any value already stored
// that is missing from the list is still shown so a save cannot drop it.
function OptionPicker({ value, options, onChange, disabled, chipLabel }: {
  value: unknown
  options: Option[]
  onChange: (next: string[]) => void
  disabled?: boolean
  chipLabel: string
}) {
  const selected = toSelected(value)
  const missing = selected.filter((item) => !options.some((option) => option.value === item))
  const all = [...options, ...missing.map((item) => ({ value: item, label: `${item} (not in ${chipLabel})` }))]

  const toggle = (next: string) => {
    onChange(selected.includes(next) ? selected.filter((item) => item !== next) : [...selected, next])
  }

  if (all.length <= 8) {
    return (
      <div className="mt-2 flex flex-wrap gap-1.5">
        {all.map((option) => {
          const active = selected.includes(option.value)
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => toggle(option.value)}
              disabled={disabled}
              aria-pressed={active}
              className={cn(
                'rounded-full border px-3 py-1.5 text-[0.7rem] font-medium transition-colors disabled:opacity-50',
                active
                  ? 'border-brand-400 bg-brand-500 text-white'
                  : 'border-white/12 bg-white/4 text-bone-200 hover:border-white/30 hover:text-white',
              )}
            >
              {option.label}
            </button>
          )
        })}
      </div>
    )
  }

  return (
    <div className="mt-2 max-h-48 space-y-1 overflow-y-auto rounded-lg border border-white/10 bg-ink-950/60 p-2">
      {all.map((option) => {
        const checked = selected.includes(option.value)
        return (
          <label key={option.value} className="flex items-center gap-2 text-xs text-bone-200">
            <input
              type="checkbox"
              checked={checked}
              disabled={disabled}
              onChange={() => toggle(option.value)}
              className="h-3.5 w-3.5 accent-brand-500"
            />
            <span className="truncate">{option.label}</span>
          </label>
        )
      })}
    </div>
  )
}

function formatMoney(value: unknown): string {
  if (value === null || value === undefined || value === '') return ''
  const amount = typeof value === 'number' ? value : Number(String(value).replace(/,/g, ''))
  if (!Number.isFinite(amount)) return ''
  const [whole, decimals] = String(amount).split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return decimals ? `${grouped}.${decimals.slice(0, 2)}` : grouped
}

// Keeps the stored value a number while showing 1,250,000 as it is typed.
function MoneyInput({ value, onChange, disabled, currency }: {
  value: unknown
  onChange: (value: unknown) => void
  disabled?: boolean
  currency?: string
}) {
  return (
    <div className="relative mt-2">
      <input
        inputMode="decimal"
        value={formatMoney(value)}
        onChange={(event) => {
          const cleaned = event.target.value.replace(/[^\d.]/g, '')
          const [whole, ...rest] = cleaned.split('.')
          const next = rest.length > 0 ? `${whole}.${rest.join('').slice(0, 2)}` : whole
          onChange(next === '' || next === '.' ? null : Number(next))
        }}
        disabled={disabled}
        placeholder="0"
        className={inputClass}
      />
      {currency ? (
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-bone-400">
          {currency}
        </span>
      ) : null}
    </div>
  )
}

function FieldInput({ field, value, onChange, disabled, lockId, currency, sceneChoices, onFrames, hasFrames }: {
  field: AdminField
  value: unknown
  onChange: (value: unknown) => void
  disabled?: boolean
  lockId?: boolean
  currency?: string
  /** Scenes attached to this record; `firstSceneId` may only point at one of them. */
  sceneChoices?: Option[]
  /** Clip fields: receives the manifest of a freshly split video. */
  onFrames?: (manifest: FrameSequenceManifest | null) => void
  hasFrames?: boolean
}) {
  if (field.relation) return <RelationSelect field={field} value={value} onChange={onChange} disabled={disabled} />

  if (field.format === 'unit-first-scene') {
    const list = sceneChoices ?? []
    return (
      <select
        value={value === null || value === undefined ? '' : String(value)}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled || list.length === 0}
        className={`mt-2 ${inputClass}`}
      >
        <option value="">{list.length === 0 ? 'Add scenes to this unit first' : '— Select —'}</option>
        {list.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    )
  }

  if (field.options && field.options.length > 0) {
    const current = value === null || value === undefined ? '' : String(value)
    // Keep a value that predates the list (or came from the API) visible instead
    // of silently showing an empty select.
    console.log('field.options', field.options, current)
    const legacy = current && !field.options.includes(current) ? current : null
    return (
      <select
        value={current}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        className={`mt-2 ${inputClass}`}
      >
        <option value="">— Select —</option>
        {legacy ? <option value={legacy}>{legacy} (not in list)</option> : null}
        {field.options.map((option) => (
          <option key={option} value={option}>
            {humanize(option)}
          </option>
        ))}
      </select>
    )
  }

  if (field.format === 'money') {
    return <MoneyInput value={value} onChange={onChange} disabled={disabled} currency={currency} />
  }

  if (field.type === 'Boolean') {
    return (
      <label className="mt-2 flex items-center gap-2 text-sm text-bone-200">
        <input
          type="checkbox"
          checked={Boolean(value)}
          onChange={(event) => onChange(event.target.checked)}
          disabled={disabled}
          className="h-4 w-4 accent-brand-500"
        />
        Enabled
      </label>
    )
  }

  if (field.type === 'Json') {
    const text = typeof value === 'string' ? value : value === null || value === undefined ? '' : JSON.stringify(value, null, 2)
    return (
      <textarea
        rows={8}
        value={text}
        onChange={(event) => onChange(event.target.value)}
        spellCheck={false}
        disabled={disabled}
        className={`mt-2 font-mono text-xs leading-5 ${textareaClass}`}
      />
    )
  }

  if (field.type === 'DateTime') {
    return (
      <input
        type="datetime-local"
        value={value ? String(value).slice(0, 16) : ''}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        className={`mt-2 ${inputClass}`}
      />
    )
  }

  if (LONG_TEXT_FIELDS.includes(field.name)) {
    return (
      <textarea
        rows={4}
        value={value === null || value === undefined ? '' : String(value)}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        className={`mt-2 ${textareaClass}`}
      />
    )
  }

  if (isMediaField(field)) {
    // A clip base is a video path: offering the image picker here is how a poster
    // ends up in Video Base and the transition requests `poster.webp-1080.mp4`.
    if (field.name === 'videoBase') {
      return (
        <MediaPicker
          value={value}
          onChange={onChange}
          disabled={disabled}
          accept="video/*"
          note="MP4/WebM, or the path of an encoded pair without extension"
          onFrames={onFrames}
          hasFrames={hasFrames}
        />
      )
    }
    return <MediaPicker value={value} onChange={onChange} disabled={disabled} />
  }

  return (
    <div>
      <input
        type={field.type === 'Int' || field.type === 'Float' ? 'number' : 'text'}
        step={field.type === 'Float' ? 'any' : undefined}
        value={value === null || value === undefined ? '' : String(value)}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled || (lockId && field.id && field.type === 'String')}
        className={`mt-2 ${inputClass}`}
      />
      {looksLikeImage(value) ? (
        <img src={String(value)} alt="" className="mt-2 h-20 w-auto rounded-lg border border-white/10 object-cover" />
      ) : null}
    </div>
  )
}

export function RecordEditorPage() {
  const { collection: collectionName = '', id = 'new' } = useParams()
  const collection = useCollection(collectionName)
  const navigate = useNavigate()
  const isNew = id === 'new'
  const readOnly = Boolean(collection?.readOnly)
  const [values, setValues] = useState<Record<string, unknown>>({})
  const [sceneOptions, setSceneOptions] = useState<Option[]>([])
  const [viewFilterOptions, setViewFilterOptions] = useState<Option[]>([])
  const [masterplanImage, setMasterplanImage] = useState('')
  const [loading, setLoading] = useState(!isNew)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!collection) return
    if (!isNew) {
      setLoading(true)
      getRecord(collection.name, id)
        .then((result) => {
          const next = { ...result.item }
          for (const field of collection.fields) {
            if (field.type === 'Json' && next[field.name] !== null && typeof next[field.name] !== 'string') {
              next[field.name] = JSON.stringify(next[field.name], null, 2)
            }
          }
          setValues(next)
        })
        .catch((cause) => setError(cause instanceof Error ? cause.message : 'Could not load record'))
        .finally(() => setLoading(false))
    }

    if (collection.name === 'Scene' || collection.name === 'Unit') {
      fetchOptions('Scene').then((result) => setSceneOptions(result.options)).catch(() => setSceneOptions([]))
    }

    if (collection.fields.some((field) => field.format === 'view-filters')) {
      fetchOptions('ViewFilter')
        .then((result) => setViewFilterOptions(result.options))
        .catch(() => setViewFilterOptions([]))
    }
  }, [collection, id, isNew])

  useEffect(() => {
    if (collection?.name !== 'Tower') return
    const projectId = typeof values.projectId === 'string' ? values.projectId : ''
    if (!projectId) return
    listCollection('Masterplan', { q: projectId, limit: 20 })
      .then((result) => {
        const match = result.items.find((item) => item.projectId === projectId)
        setMasterplanImage(typeof match?.image === 'string' ? match.image : '')
      })
      .catch(() => setMasterplanImage(''))
  }, [collection?.name, values.projectId])

  if (!collection) return <ErrorState title="Collection not found" message="This content collection is not registered." />
  if (loading) return <LoadingScreen label="Loading record" />

  const hiddenFields = HIDDEN_FIELDS[collection.name] ?? []
  const visibleFields = collection.fields.filter(
    (field) =>
      field.editable &&
      !hiddenFields.includes(field.name) &&
      !HIDDEN_EVERYWHERE.includes(field.name) &&
      !(isNew && field.id && Boolean(field.default)),
  )
  const scalarFields = visibleFields.filter((field) => field.type !== 'Json')
  console.log('scalarFields', scalarFields, visibleFields, collection.fields)
  const structuredFields = visibleFields.filter((field) => field.type === 'Json')
  const idField = collection.fields.find((field) => field.id)
  const idNeedsEntry = isNew && idField?.type === 'String' && !idField.default
  const slugField = collection.fields.find((field) => field.name === 'slug' && field.type === 'String')

  const setValue = (name: string, value: unknown) => {
    setSaved(false)
    setValues((current) => {
      const next = { ...current, [name]: value }
      if (!isNew || name !== collection.displayField) return next

      // Keep the URL-facing fields in step with the display field until the
      // editor types their own values.
      const previousSuggestion = slugify(String(current[collection.displayField] ?? ''))
      const suggestion = slugify(String(value ?? ''))

      if (idNeedsEntry && idField) {
        const currentId = String(current[idField.name] ?? '')
        if (!currentId || currentId === previousSuggestion) next[idField.name] = suggestion
      }
      if (slugField) {
        const currentSlug = String(current[slugField.name] ?? '')
        if (!currentSlug || currentSlug === previousSuggestion) next[slugField.name] = suggestion
      }
      return next
    })
  }

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (readOnly) return
    setError('')
    if (idNeedsEntry && idField && !String(values[idField.name] ?? '').trim()) {
      setError(`${humanize(idField.name)} is required — it is used in URLs and links.`)
      return
    }
    setBusy(true)
    try {
      const payload = { ...values }
      for (const field of collection.fields) {
        if (field.type === 'Json' && payload[field.name] === '') payload[field.name] = null
      }
      if (isNew) {
        for (const name of hiddenFields) {
          if (payload[name] === undefined) payload[name] = CREATE_DEFAULTS[name] ?? null
        }
      }
      if (isNew) await createRecord(collection.name, payload)
      else await updateRecord(collection.name, id, payload)
      navigate(`/admin/${collection.slug}`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save record')
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!window.confirm('Delete this record? This cannot be undone.')) return
    setBusy(true)
    try {
      await deleteRecord(collection.name, id)
      navigate(`/admin/${collection.slug}`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete record')
      setBusy(false)
    }
  }

  const togglePublish = async () => {
    const next = !values.published
    try {
      await publishRecord(collection.name, id, next)
      setValues((current) => ({ ...current, published: next }))
      setSaved(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not change publishing state')
    }
  }

  const hasPublished = collection.fields.some((field) => field.name === 'published')
  const currentlyPublished = Boolean(values.published)
  const title = String(values[collection.displayField] ?? (isNew ? 'New record' : id))

  const structuredValue = (name: string): unknown => {
    const raw = values[name]
    if (typeof raw !== 'string') return raw ?? []
    if (!raw.trim()) return []
    try {
      return JSON.parse(raw)
    } catch {
      return []
    }
  }

  // `Unit.firstSceneId` is the scene the tour opens with, so it may only point
  // at a scene the unit actually lists.
  const rawScenes = structuredValue('scenes')
  const unitSceneChoices: Option[] = (Array.isArray(rawScenes) ? (rawScenes as unknown[]) : [])
    .filter((item): item is string => typeof item === 'string')
    .map((id) => ({ value: id, label: sceneOptions.find((option) => option.value === id)?.label ?? id }))

  const renderStructured = (field: AdminField) => {    const disabled = busy || readOnly

    if (field.format === 'tags' || field.format === 'view-filters' || field.format === 'scene-ids') {
      const options =
        field.format === 'view-filters'
          ? viewFilterOptions.filter((option) => option.value !== 'all')
          : field.format === 'scene-ids'
            ? sceneOptions
            : (field.options ?? []).map((option) => ({ value: option, label: humanize(option) }))
      return (
        <OptionPicker
          value={values[field.name]}
          options={options}
          onChange={(next) => setValue(field.name, next)}
          disabled={disabled}
          chipLabel={field.format === 'scene-ids' ? 'the scene list' : 'the view list'}
        />
      )
    }

    if (collection.name === 'Scene' && field.name === 'hotspots') {
      return (
        <SceneHotspotEditor
          value={structuredValue(field.name) as never}
          onChange={(next) => setValue(field.name, next)}
          panoramaSrc={typeof values.src === 'string' ? resolveMediaUrl(values.src) : ''}
          sceneTitle={typeof values.title === 'string' ? values.title : ''}
          targetScenes={sceneOptions}
          disabled={disabled}
        />
      )
    }
    if (collection.name === 'Tower' && field.name === 'overlay') {
      return (
        <TowerOverlayEditor
          value={structuredValue(field.name) as TowerOverlay | null}
          onChange={(next) => setValue(field.name, next)}
          image={resolveMediaUrl(masterplanImage)}
          disabled={disabled}
        />
      )
    }
    if (field.name === 'rooms' && collection.name === 'Unit') {
      const planImage = collection.name === 'Unit' ? values.planImage : values.image
      return (
        <RoomHotspotEditor
          value={structuredValue(field.name) as never}
          onChange={(next) => setValue(field.name, next)}
          image={typeof planImage === 'string' ? resolveMediaUrl(planImage) : ''}
          sceneOptions={sceneOptions}
          disabled={disabled}
        />
      )
    }
    return null
  }

  return (
    <div className="max-w-5xl">
      <Link to={`/admin/${collection.slug}`} className="text-xs font-semibold uppercase tracking-[0.16em] text-bone-400 hover:text-white">
        ← {humanize(collection.name)}
      </Link>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-brand-400">{readOnly ? 'Read-only' : isNew ? 'Create' : 'Edit'}</p>
          <h1 className="mt-2 text-3xl font-medium tracking-[-0.04em] text-white">{title}</h1>
          <p className="mt-1 text-xs text-bone-400">{collection.name} · {id}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hasPublished && !isNew ? (
            <span
              className={`rounded-full border px-3 py-1 text-[0.6rem] font-semibold uppercase tracking-[0.14em] ${
                currentlyPublished ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200' : 'border-white/15 text-bone-300'
              }`}
            >
              {currentlyPublished ? 'Published' : 'Draft'}
            </span>
          ) : null}
          {!isNew && hasPublished && !readOnly ? (
            <button
              type="button"
              onClick={togglePublish}
              className="rounded-full border border-white/15 px-4 py-2 text-xs text-bone-200 hover:border-white/30 hover:text-white"
            >
              {currentlyPublished ? 'Unpublish' : 'Publish'}
            </button>
          ) : null}
        </div>
      </div>

      {error ? <div className="mt-5"><Notice>{error}</Notice></div> : null}
      {saved ? <div className="mt-5"><Notice tone="success">Publishing state saved.</Notice></div> : null}

      <form onSubmit={save} className="mt-6 space-y-6 pb-24">
        <Panel title="Details" description="These fields are read directly by the public site.">
          <div className="grid gap-5 sm:grid-cols-2">
            {scalarFields.map((field) => (
              <label key={field.name} className={LONG_TEXT_FIELDS.includes(field.name) || looksLikeImage(values[field.name]) ? 'sm:col-span-2' : ''}>
                <span className={labelClass}>
                  {humanize(field.name)}{' '}
                  {field.required && !(collection.name === 'TransitionClip' && field.name === 'videoBase') ? (
                    <span className="text-brand-400">*</span>
                  ) : null}
                </span>
                <FieldInput
                  field={field}
                  value={values[field.name]}
                  onChange={(value) => setValue(field.name, value)}
                  disabled={busy || readOnly}
                  lockId={!isNew}
                  currency={typeof values.currency === 'string' ? values.currency : undefined}
                  sceneChoices={unitSceneChoices}
                  onFrames={
                    collection.name === 'TransitionClip'
                      ? (manifest) => {
                          setValue('framesManifest', manifest)
                          // The frames are the clip, so the still it opens on comes
                          // from them too — no poster file to upload by hand.
                          if (manifest?.frames?.length && !values.poster) {
                            setValue('poster', manifest.frames[0])
                          }
                        }
                      : undefined
                  }
                  hasFrames={Boolean(
                    (values.framesManifest as { count?: number } | null | undefined)?.count,
                  )}
                />
                {fieldHint(collection.name, field.name, values) ? (
                  <span className="mt-1 block text-[0.6rem] leading-4 text-brand-300">
                    {fieldHint(collection.name, field.name, values)}
                  </span>
                ) : null}
                {field.id && field.type === 'String' ? (
                  <span className="mt-1 block text-[0.6rem] text-bone-500">
                    {!isNew
                      ? 'The id cannot change after the record exists.'
                      : collection.name === 'Room'
                        ? 'Use <unit id>--<slug>, e.g. unit-2br-1a-1504--living. Rooms placed on the unit plan get this automatically.'
                        : 'Used in URLs and links; filled in from the name until you edit it.'}
                  </span>
                ) : null}
              </label>
            ))}
          </div>
        </Panel>

        {collection.name === 'TransitionClip' ? (
          <Panel
            title="Clip preview"
            description="Exactly what the site plays, at the site's speed. A journey in the other direction plays the same frames backwards."
          >
            <ClipPreview
              manifest={
                (values.framesManifest as FrameSequenceManifest | null | undefined) ?? null
              }
            />
          </Panel>
        ) : null}

        {collection.name === 'Scene' ? (
          <Panel
            title="Default 360° view"
            description="Where the panorama opens for the visitor, and where Reset view returns to."
          >
            <SceneViewEditor
              value={
                typeof values.defaultYaw === 'number' || typeof values.defaultPitch === 'number'
                  ? {
                      yaw: typeof values.defaultYaw === 'number' ? values.defaultYaw : 0,
                      pitch: typeof values.defaultPitch === 'number' ? values.defaultPitch : 0,
                      zoom: typeof values.defaultZoom === 'number' ? values.defaultZoom : null,
                    }
                  : null
              }
              onChange={(next: SceneView | null) => {
                setValue('defaultYaw', next ? next.yaw : null)
                setValue('defaultPitch', next ? next.pitch : null)
                setValue('defaultZoom', next ? next.zoom : null)
              }}
              panoramaSrc={typeof values.src === 'string' ? resolveMediaUrl(values.src) : ''}
              sceneTitle={typeof values.title === 'string' ? values.title : ''}
              disabled={busy || readOnly}
            />
          </Panel>
        ) : null}

        {structuredFields.map((field) => {
          const visual = renderStructured(field)
          return visual ? (
            <Panel
              key={field.name}
              title={humanize(field.name)}
              description="Edit visually below, or switch to the raw data if you need to paste values."
            >
              {visual}
              <details className="mt-4">
                <summary className="cursor-pointer text-xs font-semibold uppercase tracking-[0.14em] text-bone-400">Raw JSON</summary>
                <div className="mt-2">
                  <FieldInput
                    field={field}
                    value={values[field.name]}
                    onChange={(value) => setValue(field.name, value)}
                    disabled={busy || readOnly}
                  />
                </div>
              </details>
            </Panel>
          ) : (
            <Panel key={field.name} title={humanize(field.name)}>
              <FieldInput
                field={field}
                value={values[field.name]}
                onChange={(value) => setValue(field.name, value)}
                disabled={busy}
              />
            </Panel>
          )
        })}

        <div className="sticky bottom-4 z-30 flex flex-wrap items-center gap-2 rounded-2xl border border-white/12 bg-ink-950/90 p-3 backdrop-blur-xl">
          {readOnly ? (
            <>
              <Button type="button" variant="secondary" onClick={() => navigate(`/admin/${collection.slug}`)}>
                Back to {humanize(collection.name)}
              </Button>
              <span className="text-[0.62rem] leading-5 text-bone-400">
                Generated by the CMS whenever a unit status or price changes — it cannot be edited.
              </span>
            </>
          ) : (
            <>
              <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</Button>
              <Button type="button" variant="secondary" onClick={() => navigate(`/admin/${collection.slug}`)}>Cancel</Button>
              {!isNew ? <Button type="button" variant="ghost" onClick={remove} disabled={busy}>Delete</Button> : null}
            </>
          )}
        </div>
      </form>
    </div>
  )
}
