import fs from 'node:fs'
import pg from 'pg'

const env = Object.fromEntries(
  fs
    .readFileSync(new URL('../.env', import.meta.url), 'utf8')
    .split('\n')
    .filter((line) => line.includes('=') && !line.startsWith('#'))
    .map((line) => {
      const index = line.indexOf('=')
      return [line.slice(0, index), line.slice(index + 1)]
    }),
)

const client = new pg.Client({
  connectionString: env.DB_CONNECTION_STRING,
  ssl: { rejectUnauthorized: false },
})

const collections = {
  Project: {
    icon: 'apartment',
    note: 'Project facts, coordinates and public route',
    display: '{{name}}',
    sort: null,
    archive: true,
  },
  Tower: {
    icon: 'domain',
    note: 'Tower content, master-plan hotspot and external website',
    display: '{{name}}',
    sort: 'sortOrder',
    archive: true,
  },
  UnitType: {
    icon: 'home_work',
    note: 'Reusable unit layout, floor plan and room template',
    display: '{{name}}',
    sort: null,
    archive: true,
  },
  FloorPlan: {
    icon: 'architecture',
    note: 'Floor plan image and room hotspots',
    display: '{{name}}',
    sort: null,
    archive: true,
  },
  Unit: {
    icon: 'home',
    note: 'Unit inventory, status, price and tour assignment',
    display: '{{code}}',
    sort: null,
    archive: true,
  },
  Scene: {
    icon: 'panorama',
    note: '360 panorama, caption and hotspot targets',
    display: '{{title}}',
    sort: null,
    archive: true,
  },
  Amenity: {
    icon: 'pool',
    note: 'Exterior and interior amenity content',
    display: '{{name}}',
    sort: 'sortOrder',
    archive: true,
  },
  Masterplan: {
    icon: 'map',
    note: 'Master plan image, loop video and poster',
    display: '{{id}}',
    sort: null,
    archive: true,
  },
  TransitionClip: {
    icon: 'movie',
    note: 'Video transition content between views',
    display: '{{label}}',
    sort: 'sortOrder',
    archive: true,
  },
  ViewFilter: {
    icon: 'filter_list',
    note: 'Master-plan view filters',
    display: '{{label}}',
    sort: 'sortOrder',
    archive: true,
  },
  SiteSettings: {
    icon: 'settings',
    note: 'Languages, discovery settings and enquiry consent',
    display: '{{id}}',
    sort: null,
    archive: false,
    singleton: true,
  },
  Enquiry: {
    icon: 'mail',
    note: 'Sales enquiries captured by the public site',
    display: '{{name}}',
    sort: null,
    archive: false,
  },
  UnitStatusHistory: {
    icon: 'history',
    note: 'Inventory status and price audit history',
    display: '{{status}}',
    sort: null,
    archive: false,
  },
  MediaAsset: {
    icon: 'image',
    note: 'Media metadata and CDN paths',
    display: '{{key}}',
    sort: null,
    archive: false,
  },
}

const relations = [
  { many: 'Tower', field: 'projectId', one: 'Project', reverse: 'towers' },
  { many: 'Unit', field: 'towerId', one: 'Tower', reverse: 'units' },
  { many: 'Unit', field: 'unitTypeId', one: 'UnitType', reverse: 'units' },
  { many: 'FloorPlan', field: 'unitTypeId', one: 'UnitType', reverse: 'floorPlans' },
  { many: 'Amenity', field: 'projectId', one: 'Project', reverse: 'amenities' },
  { many: 'Masterplan', field: 'projectId', one: 'Project', reverse: null },
  { many: 'Enquiry', field: 'projectId', one: 'Project', reverse: 'enquiries' },
  { many: 'UnitStatusHistory', field: 'unitId', one: 'Unit', reverse: 'history' },
]

const longText = new Set([
  'description',
  'caption',
  'note',
  'message',
  'address',
  'enquiryConsent',
  'seoDescription',
  'seoTitle',
])

const jsonFields = new Set([
  'hotspot',
  'overlay',
  'hotspots',
  'rooms',
  'discovery',
  'seo',
  'translations',
])

const tagFields = new Set(['views', 'scenes', 'languages'])

const unitStatusChoices = [
  { text: 'Available', value: 'available' },
  { text: 'Reserved', value: 'reserved' },
  { text: 'Sold', value: 'sold' },
  { text: 'Coming soon', value: 'coming_soon' },
]

const choiceFields = {
  Unit: { status: unitStatusChoices },
  UnitStatusHistory: { status: unitStatusChoices, previousStatus: unitStatusChoices },
  Enquiry: {
    status: [
      { text: 'Received', value: 'received' },
      { text: 'Contacted', value: 'contacted' },
      { text: 'Qualified', value: 'qualified' },
      { text: 'Closed', value: 'closed' },
    ],
  },
  Amenity: {
    category: [
      { text: 'Exterior', value: 'exterior' },
      { text: 'Interior', value: 'interior' },
    ],
  },
}

const relationBys = new Map(relations.map((relation) => [`${relation.many}.${relation.field}`, relation]))

function fieldMeta(collection, field, column) {
  const relation = relationBys.get(`${collection}.${field}`)

  if (relation) {
    return {
      special: 'm2o',
      interface: 'select-dropdown-m2o',
      display: 'related-values',
      options: { template: '{{name}}' },
      width: 'half',
      required: false,
    }
  }

  if (field === 'id') {
    return {
      interface: 'input',
      width: 'half',
      required: true,
      note: 'Stable content identifier. Do not change after publishing.',
    }
  }

  if (field === 'published') {
    return { interface: 'boolean', width: 'half', note: 'Controls public visibility.' }
  }

  if (field === 'sortOrder') {
    return { interface: 'numeric', width: 'half' }
  }

  if (field === 'createdAt' || field === 'updatedAt') {
    return { interface: 'datetime', width: 'half', readonly: true }
  }

  if (tagFields.has(field)) {
    return { interface: 'tags', display: 'labels', width: 'full', note: 'JSON array of values.' }
  }

  if (jsonFields.has(field)) {
    return {
      interface: 'input-code',
      options: { language: 'json' },
      width: 'full',
      note: 'Structured JSON content.',
    }
  }

  const choices = choiceFields[collection]?.[field]
  if (choices) {
    return {
      interface: 'select-dropdown',
      display: 'labels',
      options: { choices },
      width: 'half',
    }
  }

  if (field === 'websiteUrl') {
    return { interface: 'input', width: 'half', options: { placeholder: 'https://…' } }
  }

  const dataType = column.data_type
  const udt = column.udt_name
  if (dataType === 'boolean') return { interface: 'boolean', width: 'half' }
  if (dataType === 'integer' || dataType === 'bigint') return { interface: 'numeric', width: 'half' }
  if (dataType === 'numeric' || dataType === 'double precision' || dataType === 'real') {
    return { interface: 'numeric', width: 'half' }
  }
  if (dataType === 'timestamp with time zone' || dataType === 'timestamp without time zone') {
    return { interface: 'datetime', width: 'half' }
  }
  if (dataType === 'jsonb' || dataType === 'json') {
    return { interface: 'input-code', options: { language: 'json' }, width: 'full' }
  }
  if (longText.has(field)) return { interface: 'input-multiline', width: 'full' }
  if (['image', 'video', 'poster', 'thumbnail', 'src', 'preview', 'heroImage', 'planImage'].includes(field)) {
    return { interface: 'input', width: 'half', note: 'Media path or CDN URL.' }
  }
  if (udt === '_text') {
    return { interface: 'tags', display: 'labels', width: 'full' }
  }
  return { interface: 'input', width: 'half' }
}

async function main() {
  await client.connect()

  const tables = (
    await client.query(
      `select table_name from information_schema.tables
       where table_schema = 'public' and table_name = any($1)
       order by table_name`,
      [Object.keys(collections)],
    )
  ).rows.map((row) => row.table_name)

  await client.query('begin')
  try {
    await client.query(
      `delete from directus_fields where collection = any($1)`,
      [Object.keys(collections)],
    )
    await client.query(
      `delete from directus_relations where many_collection = any($1)`,
      [Object.keys(collections)],
    )
    await client.query(
      `delete from directus_collections where collection = any($1)`,
      [Object.keys(collections)],
    )

    for (const table of tables) {
      const config = collections[table]
      await client.query(
        `insert into directus_collections
          (collection, icon, note, display_template, hidden, singleton, accountability,
           archive_field, archive_app_filter, archive_value, unarchive_value, sort_field, versioning)
         values ($1,$2,$3,$4,false,$7,'all',$5,true,'false','true',$6,false)`,
        [
          table,
          config.icon,
          config.note,
          config.display,
          config.archive ? 'published' : null,
          config.sort,
          Boolean(config.singleton),
        ],
      )

      const columns = (
        await client.query(
          `select column_name, data_type, udt_name, is_nullable, column_default
           from information_schema.columns
           where table_schema = 'public' and table_name = $1
           order by ordinal_position`,
          [table],
        )
      ).rows

      let sort = 1
      for (const column of columns) {
        const meta = fieldMeta(table, column.column_name, column)
        await client.query(
          `insert into directus_fields
            (collection, field, special, interface, options, display, readonly, hidden, sort, width,
             note, required, searchable)
           values ($1,$2,$3,$4,$5,$6,$7,false,$8,$9,$10,$11,true)`,
          [
            table,
            column.column_name,
            meta.special ?? null,
            meta.interface ?? null,
            meta.options ? JSON.stringify(meta.options) : null,
            meta.display ?? null,
            meta.readonly ?? false,
            sort++,
            meta.width ?? 'full',
            meta.note ?? null,
            meta.required ?? (column.is_nullable === 'NO' && column.column_default === null),
          ],
        )
      }

      for (const relation of relations.filter((item) => item.one === table && item.reverse)) {
        await client.query(
          `insert into directus_fields
            (collection, field, special, interface, options, display, readonly, hidden, sort, width,
             note, required, searchable)
           values ($1,$2,'o2m','list-o2m',$3,'related-values',false,false,$4,'full',$5,false,true)`,
          [
            table,
            relation.reverse,
            JSON.stringify({ template: '{{name}}' }),
            sort++,
            `Related ${relation.many} records.`,
          ],
        )
      }
    }

    for (const relation of relations) {
      await client.query(
        `insert into directus_relations
          (many_collection, many_field, one_collection, one_field, one_deselect_action)
         values ($1,$2,$3,$4,'nullify')`,
        [relation.many, relation.field, relation.one, relation.reverse],
      )
    }

    await client.query('commit')
    console.log(`Directus collections provisioned: ${tables.join(', ')}`)
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    await client.end()
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
