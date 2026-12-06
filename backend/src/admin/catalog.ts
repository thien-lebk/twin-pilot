import { Prisma } from '@prisma/client'

export const ADMIN_MODELS = [
  'Country',
  'Project',
  'Tower',
  'Unit',
  'Room',
  'UnitStatusHistory',
  'Scene',
  'Amenity',
  'Masterplan',
  'TransitionClip',
  'ViewFilter',
  'SiteSettings',
  'MediaAsset',
  'Enquiry',
] as const

export type AdminModel = (typeof ADMIN_MODELS)[number]

// Collections the CMS may display but never write: rows are produced by the API itself.
const READ_ONLY_MODELS = new Set<string>(['UnitStatusHistory'])

export function isReadOnlyModel(name: string): boolean {
  return READ_ONLY_MODELS.has(name)
}

const relationTargets: Record<string, string> = {
  countryId: 'Country',
  projectId: 'Project',
  towerId: 'Tower',
  unitId: 'Unit',
  sceneId: 'Scene',
  amenityId: 'Amenity',
}

const displayFields: Record<string, string> = {
  Country: 'name',
  Project: 'name',
  Tower: 'name',
  Unit: 'code',
  Room: 'label',
  UnitStatusHistory: 'status',
  Scene: 'title',
  Amenity: 'name',
  Masterplan: 'id',
  TransitionClip: 'label',
  ViewFilter: 'label',
  SiteSettings: 'id',
  MediaAsset: 'key',
  Enquiry: 'name',
}

const listFields: Record<string, string[]> = {
  Country: ['name', 'isoCode', 'sortOrder', 'published'],
  Project: ['name', 'slug', 'city', 'countryId', 'published'],
  Tower: ['name', 'code', 'projectId', 'published'],
  Unit: ['code', 'floor', 'status', 'price', 'published'],
  Room: ['label', 'unitId', 'sortOrder', 'published'],
  UnitStatusHistory: ['status', 'previousStatus', 'actor', 'createdAt'],
  Scene: ['title', 'roomId', 'published'],
  Amenity: ['name', 'category', 'sceneId', 'published'],
  Masterplan: ['projectId', 'image', 'published'],
  TransitionClip: ['label', 'fromView', 'toView', 'towerId', 'amenityId', 'published'],
  ViewFilter: ['label', 'sortOrder', 'published'],
  SiteSettings: ['id', 'defaultLanguage', 'defaultProjectSlug'],
  MediaAsset: ['key', 'mimeType', 'url'],
  Enquiry: ['name', 'email', 'status', 'createdAt'],
}

// Columns stay `String` in the database so the API and the public filters can
// keep comparing plain strings, but the admin offers the values that exist.
function enumValues(name: string): string[] {
  return Prisma.dmmf.datamodel.enums.find((item) => item.name === name)?.values.map((value) => value.name) ?? []
}

const CURRENCIES = ['AED', 'USD', 'EUR', 'GBP', 'SAR', 'QAR', 'INR']

// Unit.views stores the label shown on the unit panel; Tower.views stores the
// ViewFilter ids the master-plan filter bar uses.
const UNIT_VIEW_LABELS = ['Sea view', 'Partial sea view', 'Pool view', 'Heritage Museum view']

// Stored as plain strings; the admin offers the values the frontend understands.
const AMENITY_CATEGORIES = ['exterior', 'interior']

// The screens a transition clip can move between. `amenity` covers every
// exterior 360° view (pool deck, promenade, courtyard…) so a project does not
// have to invent a view name per scene.
const TRANSITION_VIEWS = ['masterplan', 'tower', 'amenity', 'unit']

const fieldOptions: Record<string, Record<string, readonly string[]>> = {
  Unit: { status: enumValues('UnitStatus'), currency: CURRENCIES, views: UNIT_VIEW_LABELS },
  Amenity: { category: AMENITY_CATEGORIES },
  Enquiry: { status: enumValues('EnquiryStatus') },
  TransitionClip: { fromView: TRANSITION_VIEWS, toView: TRANSITION_VIEWS },
}

// Widget hints for JSON columns that hold a simple list of strings.
// `tags` uses the options above, `view-filters` and `scene-ids` load their
// options from the ViewFilter and Scene collections.
const fieldFormats: Record<string, Record<string, string>> = {
  Unit: { price: 'money', views: 'tags', scenes: 'scene-ids', firstSceneId: 'unit-first-scene' },
  Tower: { views: 'view-filters' },
  Room: { sceneIds: 'scene-ids' },
}

// A clip base is the path without extension — the player appends `-1080.mp4` /
// `-720.mp4`. Storing the poster's `.webp` here (or any image) produces a URL
// like `poster.webp-1080.mp4` that no browser can demux, so reject it on save.
const IMAGE_FILE = /\.(?:avif|gif|jpe?g|png|svg|webp)(?:$|[?#])/i

/** Validation the Prisma schema cannot express. Returns an error message or null. */
export function validateRecordFields(modelName: string, data: Record<string, unknown>): string | null {
  if (modelName === 'TransitionClip') {
    const base = data.videoBase
    if (typeof base === 'string' && IMAGE_FILE.test(base)) {
      return 'Video Base must be the clip path without an image extension (e.g. /media/transitions/master-to-tower) — the poster belongs in Poster'
    }
  }
  return null
}

/** URL-friendly collection name: UnitStatusHistory → unit-status-history. */
export function modelSlug(name: string): string {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()
}

const modelMap = new Map(Prisma.dmmf.datamodel.models.map((model) => [model.name, model]))

export function getModel(name: string) {
  if (!ADMIN_MODELS.includes(name as AdminModel)) return undefined
  return modelMap.get(name)
}

export function isAdminModel(name: string): name is AdminModel {
  return ADMIN_MODELS.includes(name as AdminModel)
}

export function modelDisplayField(name: string): string {
  return displayFields[name] ?? 'id'
}

export function modelListFields(name: string): string[] {
  return listFields[name] ?? ['id']
}

export function targetForField(field: string): string | undefined {
  return relationTargets[field]
}

export function adminSchema() {
  return ADMIN_MODELS.map((name) => {
    const model = modelMap.get(name)
    if (!model) throw new Error(`Prisma model not found: ${name}`)
    const idField = model.fields.find((field) => field.isId)?.name ?? 'id'
    return {
      name,
      slug: modelSlug(name),
      readOnly: isReadOnlyModel(name),
      displayField: modelDisplayField(name),
      listFields: modelListFields(name),
      idField,
      fields: [
        ...model.fields
          .filter((field) => field.kind !== 'object')
          .map((field) => ({
            name: field.name,
            type: field.type,
            isList: field.isList,
            required: field.isRequired,
            id: field.isId,
            unique: field.isUnique,
            default:
              field.hasDefaultValue && field.default !== undefined
                ? typeof field.default === 'object'
                  ? JSON.stringify(field.default)
                  : String(field.default)
                : null,
            editable: field.name !== 'createdAt' && field.name !== 'updatedAt',
            relation: targetForField(field.name) ?? null,
            options: fieldOptions[name]?.[field.name] ?? null,
            format: fieldFormats[name]?.[field.name] ?? null,
          })),
        // Rooms are their own collection, but the plan editor draws them on the
        // unit form, so the schema advertises them as one more field.
        ...(name === 'Unit' ? [ROOMS_FIELD] : []),
      ],
    }
  })
}

const ROOMS_FIELD = {
  name: 'rooms',
  type: 'Json',
  isList: false,
  required: false,
  id: false,
  unique: false,
  default: null,
  editable: true,
  relation: null,
  options: null,
  format: 'rooms',
}
