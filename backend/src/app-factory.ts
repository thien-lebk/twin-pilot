import cookie from '@fastify/cookie'
import cors from '@fastify/cors'
import rateLimit from '@fastify/rate-limit'
import swagger from '@fastify/swagger'
import { PrismaClient } from '@prisma/client'
import Fastify, { type FastifyInstance, type FastifyReply } from 'fastify'
import { ZodError } from 'zod'
import { prisma as defaultPrisma } from './db.js'
import { registerAdminRoutes } from './admin/routes.js'
import { registerMediaRoutes } from './admin/media.js'
import {
  amenityDto,
  countryDto,
  masterplanDto,
  projectDto,
  sceneDto,
  towerDto,
  transitionClipDto,
  unitDto,
} from './serializers.js'
import {
  bootstrapQuery,
  createEnquirySchema,
  projectSlugParams,
  towerIdParams,
  unitIdParams,
  unitListQuery,
} from './schemas.js'

type BuildAppOptions = {
  prisma?: PrismaClient
  logger?: boolean
  instance?: FastifyInstance
}

class HttpError extends Error {
  constructor(
    readonly statusCode: number,
    message: string,
    readonly details?: unknown,
  ) {
    super(message)
  }
}

function parse<T>(schema: { parse: (value: unknown) => T }, value: unknown): T {
  try {
    return schema.parse(value)
  } catch (error) {
    if (error instanceof ZodError) {
      throw new HttpError(400, 'Invalid request', error.issues)
    }
    throw error
  }
}

function cache(reply: FastifyReply) {
  reply.header('Cache-Control', 'public, max-age=30, stale-while-revalidate=300')
  reply.header('Vary', 'Accept-Language')
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

/**
 * Scene ids the unit tour may open: the ticked `Unit.scenes` plus every scene a
 * room points at, so a room button can never fall back to another room.
 */
export function unitTourSceneIds(unit: {
  scenes: unknown
  rooms?: Array<{ sceneIds?: unknown }>
}): string[] {
  const roomIds = (unit.rooms ?? []).flatMap((room) => stringArray(room?.sceneIds))
  return [...new Set([...stringArray(unit.scenes), ...roomIds])]
}

const unitViewLabels: Record<string, string> = {
  sea: 'Sea view',
  pool: 'Pool view',
  'partial-sea': 'Partial sea view',
  heritage: 'Heritage Museum view',
}

async function loadProject(db: PrismaClient, slug: string) {
  const project = await db.project.findFirst({
    where: { slug, published: true },
    include: {
      masterplan: true,
      towers: {
        where: { published: true },
        orderBy: { sortOrder: 'asc' },
        include: {
          units: {
            where: { published: true },
            select: { id: true },
          },
        },
      },
      amenities: {
        where: { published: true },
        orderBy: { sortOrder: 'asc' },
      },
    },
  })

  if (!project) throw new HttpError(404, 'Project not found')
  return project
}

export async function buildApp(options: BuildAppOptions = {}) {
  const db = options.prisma ?? defaultPrisma
  const app =
    options.instance ??
    Fastify({
      logger:
        options.logger === false
          ? false
          : { level: process.env.LOG_LEVEL ?? 'info', transport: undefined },
    })

  const origins = new Set(
    (
      process.env.CORS_ORIGIN ??
      'http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173'
    )
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  )

  await app.register(rateLimit, { global: false })

  await app.register(cookie)

  await app.register(cors, {
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Accept', 'Authorization', 'X-CSRF-Token'],
    origin: (origin, callback) => {
      if (!origin || origins.has(origin)) {
        callback(null, true)
        return
      }
      callback(new Error('Origin is not allowed'), false)
    },
  })

  await app.register(swagger, {
    openapi: {
      info: {
        title: 'Twin 360 public API',
        description: 'Read-only project discovery API for the IMKAN pilot.',
        version: '1.0.0',
      },
      servers: [{ url: '/' }],
      tags: [
        { name: 'health', description: 'Service health' },
        { name: 'projects', description: 'Project discovery and master plan' },
        { name: 'towers', description: 'Tower and floor data' },
        { name: 'units', description: 'Unit details and tours' },
        { name: 'amenities', description: 'Exterior and interior amenities' },
        { name: 'enquiries', description: 'Sales enquiries' },
      ],
    },
  })


  await registerAdminRoutes(app, db)
  await registerMediaRoutes(app, db)

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof HttpError) {
      return reply.code(error.statusCode).send({
        error: error.message,
        details: error.details,
      })
    }
    if (error instanceof ZodError) {
      return reply.code(400).send({ error: 'Invalid request', details: error.issues })
    }
    request.log.error(error)
    return reply.code(500).send({ error: 'Internal server error' })
  })

  app.get(
    '/v1/health',
    {
      schema: {
        tags: ['health'],
        summary: 'Health check',
      },
    },
    async () => {
      await db.$queryRaw`select 1`
      return { status: 'ok', database: 'up' }
    },
  )

  app.get(
    '/v1/projects',
    {
      schema: {
        tags: ['projects'],
        summary: 'List published projects for the globe',
      },
    },
    async (_request, reply) => {
      cache(reply)
      const projects = await db.project.findMany({
        where: { published: true },
        orderBy: { createdAt: 'asc' },
      })
      return { projects: projects.map(projectDto) }
    },
  )

  app.get(
    '/v1/countries',
    {
      schema: {
        tags: ['projects'],
        summary: 'Countries and their published projects for the globe',
      },
    },
    async (_request, reply) => {
      cache(reply)
      const countries = await db.country.findMany({
        where: { published: true },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        include: {
          projects: {
            where: { published: true },
            orderBy: { createdAt: 'asc' },
          },
        },
      })
      // Projects that have no country yet still need to be reachable, so the
      // globe can draw them as standalone pins instead of hiding them.
      const unassigned = await db.project.findMany({
        where: { published: true, countryId: null },
        orderBy: { createdAt: 'asc' },
      })
      return { countries: countries.map(countryDto), unassigned: unassigned.map(projectDto) }
    },
  )

  app.get<{ Params: { slug: string } }>(
    '/v1/projects/:slug/bootstrap',
    {
      schema: {
        tags: ['projects'],
        summary: 'Project discovery payload for the public journey',
        params: {
          type: 'object',
          required: ['slug'],
          properties: { slug: { type: 'string' } },
        },
        querystring: {
          type: 'object',
          properties: { lang: { type: 'string', enum: ['en', 'ar'] } },
        },
      },
    },
    async (request, reply) => {
      const { slug } = parse(projectSlugParams, request.params)
      const query = parse(bootstrapQuery, request.query)
      const project = await loadProject(db, slug)
      const filters = await db.viewFilter.findMany({
        where: { published: true },
        orderBy: { sortOrder: 'asc' },
        select: { id: true, label: true },
      })
      // Clips are optional per project: one without clips simply navigates
      // without a video transition.
      const clips = await db.transitionClip.findMany({
        where: { published: true, OR: [{ projectId: project.id }, { projectId: null }] },
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      })
      cache(reply)
      return {
        project: projectDto(project),
        masterplan: masterplanDto(project.masterplan),
        towers: project.towers.map(towerDto),
        amenities: project.amenities.map(amenityDto),
        transitionClips: clips.map(transitionClipDto),
        filters,
        language: query.lang,
      }
    },
  )

  app.get<{ Params: { slug: string } }>(
    '/v1/projects/:slug/towers',
    {
      schema: {
        tags: ['projects'],
        summary: 'List towers for a project',
        params: {
          type: 'object',
          required: ['slug'],
          properties: { slug: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const { slug } = parse(projectSlugParams, request.params)
      const project = await loadProject(db, slug)
      cache(reply)
      return { towers: project.towers.map(towerDto) }
    },
  )

  app.get<{ Params: { id: string } }>(
    '/v1/towers/:id',
    {
      schema: {
        tags: ['towers'],
        summary: 'Get a tower and its unit summary',
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const { id } = parse(towerIdParams, request.params)
      const tower = await db.tower.findFirst({
        where: { OR: [{ id }, { slug: id }], published: true },
        include: {
          project: true,
          units: { where: { published: true }, select: { id: true } },
        },
      })
      if (!tower) throw new HttpError(404, 'Tower not found')
      cache(reply)
      return {
        tower: towerDto(tower),
        project: projectDto(tower.project),
      }
    },
  )

  app.get<{ Params: { id: string } }>(
    '/v1/towers/:id/units',
    {
      schema: {
        tags: ['towers'],
        summary: 'List units in a tower',
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string' } },
        },
        querystring: {
          type: 'object',
          properties: {
            lang: { type: 'string', enum: ['en', 'ar'] },
            status: {
              type: 'string',
              enum: ['available', 'reserved', 'sold', 'coming_soon'],
            },
            view: { type: 'string' },
            type: { type: 'string' },
            floor: { type: 'string' },
          },
        },
      },
    },
    async (request, reply) => {
      const { id } = parse(towerIdParams, request.params)
      const query = parse(unitListQuery, request.query)
      const tower = await db.tower.findFirst({
        where: { OR: [{ id }, { slug: id }], published: true },
        select: { id: true },
      })
      if (!tower) throw new HttpError(404, 'Tower not found')

      const units = await db.unit.findMany({
        include: { rooms: { where: { published: true }, orderBy: { sortOrder: 'asc' } } },
        where: {
          towerId: tower.id,
          published: true,
          ...(query.status ? { status: query.status } : {}),
          ...(query.view ? { views: { array_contains: unitViewLabels[query.view] } } : {}),
          ...(query.type ? { type: { contains: query.type, mode: 'insensitive' } } : {}),
          ...(query.floor ? { floor: query.floor } : {}),
        },
        orderBy: [{ floor: 'asc' }, { code: 'asc' }],
      })
      cache(reply)
      return { units: units.map(unitDto) }
    },
  )

  app.get<{ Params: { id: string } }>(
    '/v1/units/:id',
    {
      schema: {
        tags: ['units'],
        summary: 'Get unit details and its tower',
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const { id } = parse(unitIdParams, request.params)
      const unit = await db.unit.findFirst({
        where: { id, published: true },
        include: {
          tower: { include: { project: true } },
          rooms: { where: { published: true }, orderBy: { sortOrder: 'asc' } },
        },
      })
      if (!unit) throw new HttpError(404, 'Unit not found')
      cache(reply)
      return {
        unit: unitDto(unit),
        tower: towerDto(unit.tower),
        project: projectDto(unit.tower.project),
      }
    },
  )

  app.get<{ Params: { id: string } }>(
    '/v1/units/:id/tour',
    {
      schema: {
        tags: ['units'],
        summary: 'Get the unit tour scenes',
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const { id } = parse(unitIdParams, request.params)
      const unit = await db.unit.findFirst({
        where: { id, published: true },
        include: {
          tower: { include: { project: true } },
          rooms: { where: { published: true }, orderBy: { sortOrder: 'asc' } },
        },
      })
      if (!unit) throw new HttpError(404, 'Unit not found')
      const scenes = await db.scene.findMany({
        where: { id: { in: unitTourSceneIds(unit) }, published: true },
      })
      cache(reply)
      return {
        unit: unitDto(unit),
        tower: towerDto(unit.tower),
        project: projectDto(unit.tower.project),
        scenes: scenes.map(sceneDto),
      }
    },
  )

  app.get<{ Params: { id: string } }>(
    '/v1/amenities/:id',
    {
      schema: {
        tags: ['amenities'],
        summary: 'Get an amenity and its 360 scene',
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const { id } = parse(unitIdParams, request.params)
      const amenity = await db.amenity.findFirst({
        where: { id, published: true },
      })
      if (!amenity) throw new HttpError(404, 'Amenity not found')
      const scene = await db.scene.findFirst({
        where: { id: amenity.sceneId, published: true },
      })
      if (!scene) throw new HttpError(404, 'Amenity scene not found')
      cache(reply)
      return { amenity: amenityDto(amenity), scene: sceneDto(scene) }
    },
  )

  app.post(
    '/v1/enquiries',
    {
      config: {
        rateLimit: { max: 5, timeWindow: '1 minute' },
      },
      schema: {
        tags: ['enquiries'],
        summary: 'Submit a sales enquiry',
        body: {
          type: 'object',
          required: ['name', 'consent'],
          properties: {
            projectId: { type: 'string' },
            unitId: { type: 'string' },
            name: { type: 'string' },
            email: { type: 'string' },
            phone: { type: 'string' },
            message: { type: 'string' },
            consent: { type: 'boolean' },
            language: { type: 'string', enum: ['en', 'ar'] },
            source: { type: 'string' },
          },
        },
      },
    },
    async (request, reply) => {
      const input = parse(createEnquirySchema, request.body)

      if (input.projectId) {
        const project = await db.project.findUnique({ where: { id: input.projectId } })
        if (!project) throw new HttpError(404, 'Project not found')
      }
      if (input.unitId) {
        const unit = await db.unit.findUnique({ where: { id: input.unitId } })
        if (!unit) throw new HttpError(404, 'Unit not found')
      }

      const enquiry = await db.enquiry.create({
        data: {
          projectId: input.projectId,
          unitId: input.unitId,
          name: input.name,
          email: input.email,
          phone: input.phone,
          message: input.message,
          consent: input.consent,
          language: input.language,
          source: input.source,
        },
      })

      return reply.code(201).send({
        id: enquiry.id,
        status: enquiry.status,
        createdAt: enquiry.createdAt,
      })
    },
  )

  app.get(
    '/openapi.json',
    {
      schema: { hide: true },
    },
    async (_request, reply) => {
      reply.type('application/json')
      return app.swagger()
    },
  )

  app.get(
    '/docs',
    {
      schema: { hide: true },
    },
    async (_request, reply) => {
      reply.type('text/html').send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Twin 360 API docs</title>
    <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
    <script>
      window.SwaggerUIBundle({ url: './openapi.json', dom_id: '#swagger-ui' })
    </script>
  </body>
</html>`)
    },
  )

  return app
}
