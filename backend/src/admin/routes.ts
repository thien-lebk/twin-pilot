import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { Prisma, type PrismaClient } from '@prisma/client'
import { z } from 'zod'
import {
  ADMIN_MODELS,
  adminSchema,
  getModel,
  isAdminModel,
  isReadOnlyModel,
  modelDisplayField,
  modelListFields,
  targetForField,
  validateRecordFields,
} from './catalog.js'
import {
  clearSession,
  clearSessionCookie,
  createSession,
  hashPassword,
  loadAdminContext,
  publicUser,
  requireAdmin,
  requireCsrf,
  requirePermission,
  verifyPassword,
  type AdminContext,
} from './auth.js'

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1).max(200),
})

const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(200),
})

const userSchema = z.object({
  email: z.string().trim().email(),
  name: z.string().trim().min(1).max(120),
  password: z.string().min(8).max(200).optional(),
  roleId: z.string().min(1),
  active: z.boolean().optional(),
})

const roleSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().max(500).nullable().optional(),
  permissions: z.record(z.string(), z.array(z.string())).optional(),
})

function parse<T>(schema: { parse: (value: unknown) => T }, value: unknown): T {
  return schema.parse(value)
}

function modelDelegate(db: PrismaClient, modelName: string) {
  const key = modelName.charAt(0).toLowerCase() + modelName.slice(1)
  return (db as unknown as Record<string, unknown>)[key] as {
    findMany: (args?: unknown) => Promise<unknown[]>
    findUnique: (args: unknown) => Promise<unknown>
    create: (args: unknown) => Promise<unknown>
    update: (args: unknown) => Promise<unknown>
    delete: (args: unknown) => Promise<unknown>
    count: (args?: unknown) => Promise<number>
  }
}

function scalarFields(modelName: string) {
  const model = getModel(modelName)
  if (!model) return []
  return model.fields.filter((field) => field.kind === 'scalar')
}

function isJsonValue(value: unknown): boolean {
  try {
    JSON.stringify(value)
    return true
  } catch {
    return false
  }
}

function coerceRecord(modelName: string, input: unknown, create: boolean): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Request body must be a JSON object')
  }

  const source = input as Record<string, unknown>
  const result: Record<string, unknown> = {}

  for (const field of scalarFields(modelName)) {
    if (!(field.name in source)) continue
    if (field.name === 'createdAt' || field.name === 'updatedAt') continue
    if (!create && field.isId) continue

    let value = source[field.name]
    if (value === '' && !field.isRequired) value = null
    if (field.isId && create && field.type === 'String' && (value === undefined || String(value).trim() === '')) {
      throw new Error(`${field.name} is required`)
    }
    if (value === null || value === undefined) {
      if (field.isRequired && create) throw new Error(`${field.name} is required`)
      result[field.name] = null
      continue
    }

    switch (field.type) {
      case 'Int': {
        const number = Number(value)
        if (!Number.isInteger(number)) throw new Error(`${field.name} must be an integer`)
        result[field.name] = number
        break
      }
      case 'Float': {
        const number = Number(value)
        if (!Number.isFinite(number)) throw new Error(`${field.name} must be a number`)
        result[field.name] = number
        break
      }
      case 'Boolean':
        result[field.name] = value === true || value === 'true' || value === 1 || value === '1'
        break
      case 'DateTime': {
        const date = new Date(String(value))
        if (Number.isNaN(date.getTime())) throw new Error(`${field.name} must be a date`)
        result[field.name] = date
        break
      }
      case 'Json': {
        if (typeof value === 'string') {
          try {
            value = JSON.parse(value)
          } catch {
            throw new Error(`${field.name} must be valid JSON`)
          }
        }
        if (!isJsonValue(value)) throw new Error(`${field.name} must be valid JSON`)
        result[field.name] = value
        break
      }
      default:
        result[field.name] = String(value)
    }
  }

  const problem = validateRecordFields(modelName, result)
  if (problem) throw new Error(problem)

  return result
}

function modelId(modelName: string): string {
  return getModel(modelName)?.fields.find((field) => field.isId)?.name ?? 'id'
}

function idWhere(modelName: string, id: string): Record<string, unknown> {
  return { [modelId(modelName)]: id }
}

type UnitRoomInput = {
  id?: unknown
  label?: unknown
  shortLabel?: unknown
  sceneIds?: unknown
  planHotspot?: { x?: unknown; y?: unknown; label?: unknown }
}

/**
 * Rooms are their own records, but the plan editor draws them inside the unit
 * form: it sends the whole array and this syncs it. Ids are namespaced by unit
 * because the table is global and every unit wants to call one room `living`.
 */
function roomIdForUnit(unitId: string, roomId: string): string {
  return roomId.startsWith(`${unitId}--`) ? roomId : `${unitId}--${roomId}`
}

function roomSlug(roomId: string): string {
  const index = roomId.indexOf('--')
  return index === -1 ? roomId : roomId.slice(index + 2)
}

async function readUnitRooms(db: PrismaClient, unitId: string) {
  const rows = await db.room.findMany({ where: { unitId }, orderBy: { sortOrder: 'asc' } })
  return rows.map((room) => ({
    id: roomSlug(room.id),
    label: room.label,
    shortLabel: room.shortLabel,
    sceneIds: Array.isArray(room.sceneIds) ? room.sceneIds : [],
    planHotspot: { x: room.planX, y: room.planY, label: room.planLabel },
  }))
}

async function syncUnitRooms(db: PrismaClient, unitId: string, input: unknown) {
  if (!Array.isArray(input)) return
  const rooms = input as UnitRoomInput[]
  const keep: string[] = []

  for (const [index, room] of rooms.entries()) {
    const slug = String(room.id ?? `room-${index + 1}`)
    const id = roomIdForUnit(unitId, slug)
    keep.push(id)
    const label = String(room.label ?? `Room ${index + 1}`)
    const data = {
      unitId,
      label,
      shortLabel: String(room.shortLabel ?? label),
      sceneIds: Array.isArray(room.sceneIds) ? room.sceneIds : [],
      planX: Number(room.planHotspot?.x ?? 0.5),
      planY: Number(room.planHotspot?.y ?? 0.5),
      planLabel: String(room.planHotspot?.label ?? label),
      sortOrder: index,
    }
    await db.room.upsert({ where: { id }, create: { id, ...data }, update: data })
  }

  await db.room.deleteMany({ where: { unitId, id: { notIn: keep } } })
}

async function audit(
  db: PrismaClient,
  actor: AdminContext['user'] | null,
  action: string,
  entity: string,
  entityId: string | null,
  before?: unknown,
  after?: unknown,
): Promise<void> {
  try {
    await db.adminAuditLog.create({
      data: {
        actorId: actor?.id ?? null,
        action,
        entity,
        entityId,
        before: before === undefined ? undefined : (JSON.parse(JSON.stringify(before)) as Prisma.InputJsonValue),
        after: after === undefined ? undefined : (JSON.parse(JSON.stringify(after)) as Prisma.InputJsonValue),
      },
    })
  } catch {
    // Auditing must not make a successful content write fail.
  }
}

function isSuperAdmin(context: AdminContext): boolean {
  return context.user.role.name === 'Administrator'
}

function requireSuperAdmin(context: AdminContext, reply: FastifyReply): boolean {
  if (isSuperAdmin(context)) return true
  reply.code(403).send({ error: 'Administrator access required' })
  return false
}

function safeUser(user: {
  id: string
  email: string
  name: string
  active: boolean
  lastLoginAt: Date | null
  role: { id: string; name: string }
}) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    active: user.active,
    lastLoginAt: user.lastLoginAt,
    role: user.role,
  }
}

export async function registerAdminRoutes(app: FastifyInstance, db: PrismaClient): Promise<void> {
  app.post('/v1/admin/auth/login', async (request, reply) => {
    let input: z.infer<typeof loginSchema>
    try {
      input = parse(loginSchema, request.body)
    } catch {
      return reply.code(400).send({ error: 'Email and password are required' })
    }

    const user = await db.adminUser.findUnique({
      where: { email: input.email.toLowerCase() },
      include: { role: true },
    })

    if (!user || !user.active || !(await verifyPassword(input.password, user.passwordHash))) {
      await audit(db, null, 'login-failed', 'AdminUser', user?.id ?? input.email)
      return reply.code(401).send({ error: 'Invalid email or password' })
    }

    await db.adminUser.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } })
    const result = await createSession(db, user, request, reply)
    await audit(db, result.user, 'login', 'AdminUser', user.id)
    return reply.send(result)
  })

  app.post('/v1/admin/auth/logout', { preHandler: (request, reply) => requireAdmin(db, request, reply) }, async (request, reply) => {
    if (!requireCsrf(request, reply)) return
    await clearSession(db, request)
    clearSessionCookie(reply)
    return reply.send({ ok: true })
  })

  app.get('/v1/admin/auth/me', { preHandler: (request, reply) => requireAdmin(db, request, reply) }, async (request) => ({
    user: request.adminContext!.user,
    csrfToken: request.adminContext!.session.csrfToken,
  }))

  app.post(
    '/v1/admin/auth/change-password',
    { preHandler: (request, reply) => requireAdmin(db, request, reply) },
    async (request, reply) => {
      if (!requireCsrf(request, reply)) return
      const input = parse(passwordChangeSchema, request.body)
      const user = await db.adminUser.findUnique({ where: { id: request.adminContext!.user.id } })
      if (!user || !(await verifyPassword(input.currentPassword, user.passwordHash))) {
        return reply.code(400).send({ error: 'Current password is incorrect' })
      }
      await db.adminUser.update({
        where: { id: user.id },
        data: { passwordHash: await hashPassword(input.newPassword) },
      })
      await db.adminSession.deleteMany({ where: { userId: user.id } })
      clearSessionCookie(reply)
      await audit(db, request.adminContext!.user, 'change-password', 'AdminUser', user.id)
      return reply.send({ ok: true })
    },
  )

  app.get('/v1/admin/schema', { preHandler: (request, reply) => requireAdmin(db, request, reply) }, async (request, reply) => {
    if (!request.adminContext) return
    return reply.send({
      collections: adminSchema(),
      role: request.adminContext.user.role,
    })
  })

  app.get('/v1/admin/options/:model', { preHandler: (request, reply) => requireAdmin(db, request, reply) }, async (request, reply) => {
    const modelName = (request.params as { model: string }).model
    if (!isAdminModel(modelName) && modelName !== 'AdminRole') {
      return reply.code(404).send({ error: 'Unknown model' })
    }
    if (modelName === 'AdminRole') {
      const roles = await db.adminRole.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } })
      return reply.send({ options: roles.map((role) => ({ value: role.id, label: role.name })) })
    }

    const display = modelDisplayField(modelName)
    const rows = await modelDelegate(db, modelName).findMany({
      select: { [modelId(modelName)]: true, [display]: true },
      orderBy: { [display]: 'asc' },
      take: 500,
    })
    return reply.send({
      options: rows.map((row) => {
        const value = (row as Record<string, unknown>)[modelId(modelName)]
        const label = (row as Record<string, unknown>)[display] ?? String(value)
        return { value, label: String(label) }
      }),
    })
  })

  app.get('/v1/admin/audit', { preHandler: (request, reply) => requireAdmin(db, request, reply) }, async (request, reply) => {
    if (!requireSuperAdmin(request.adminContext!, reply)) return
    const rows = await db.adminAuditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 150,
      include: { actor: { select: { id: true, email: true, name: true } } },
    })
    return reply.send({ items: rows })
  })

  app.get('/v1/admin/users', { preHandler: (request, reply) => requireAdmin(db, request, reply) }, async (request, reply) => {
    if (!requireSuperAdmin(request.adminContext!, reply)) return
    const users = await db.adminUser.findMany({
      include: { role: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'asc' },
    })
    return reply.send({ items: users.map(safeUser) })
  })

  app.post('/v1/admin/users', { preHandler: (request, reply) => requireAdmin(db, request, reply) }, async (request, reply) => {
    if (!requireSuperAdmin(request.adminContext!, reply) || !requireCsrf(request, reply)) return
    const input = parse(userSchema, request.body)
    if (!input.password) return reply.code(400).send({ error: 'Password is required' })
    const role = await db.adminRole.findUnique({ where: { id: input.roleId } })
    if (!role) return reply.code(400).send({ error: 'Role not found' })
    const user = await db.adminUser.create({
      data: {
        email: input.email.toLowerCase(),
        name: input.name,
        passwordHash: await hashPassword(input.password),
        roleId: input.roleId,
        active: input.active ?? true,
      },
      include: { role: { select: { id: true, name: true } } },
    })
    await audit(db, request.adminContext!.user, 'create', 'AdminUser', user.id, undefined, safeUser(user))
    return reply.code(201).send({ user: safeUser(user) })
  })

  app.patch('/v1/admin/users/:id', { preHandler: (request, reply) => requireAdmin(db, request, reply) }, async (request, reply) => {
    if (!requireSuperAdmin(request.adminContext!, reply) || !requireCsrf(request, reply)) return
    const id = (request.params as { id: string }).id
    const input = parse(userSchema.partial(), request.body)
    const existing = await db.adminUser.findUnique({ where: { id }, include: { role: true } })
    if (!existing) return reply.code(404).send({ error: 'User not found' })
    if (input.roleId) {
      const role = await db.adminRole.findUnique({ where: { id: input.roleId } })
      if (!role) return reply.code(400).send({ error: 'Role not found' })
    }
    const user = await db.adminUser.update({
      where: { id },
      data: {
        ...(input.email ? { email: input.email.toLowerCase() } : {}),
        ...(input.name ? { name: input.name } : {}),
        ...(input.roleId ? { roleId: input.roleId } : {}),
        ...(input.active !== undefined ? { active: input.active } : {}),
        ...(input.password ? { passwordHash: await hashPassword(input.password) } : {}),
      },
      include: { role: { select: { id: true, name: true } } },
    })
    await audit(db, request.adminContext!.user, 'update', 'AdminUser', user.id, safeUser(existing as never), safeUser(user))
    return reply.send({ user: safeUser(user) })
  })

  app.get('/v1/admin/roles', { preHandler: (request, reply) => requireAdmin(db, request, reply) }, async (request, reply) => {
    if (!requireSuperAdmin(request.adminContext!, reply)) return
    const roles = await db.adminRole.findMany({ orderBy: { name: 'asc' } })
    return reply.send({ items: roles })
  })

  app.post('/v1/admin/roles', { preHandler: (request, reply) => requireAdmin(db, request, reply) }, async (request, reply) => {
    if (!requireSuperAdmin(request.adminContext!, reply) || !requireCsrf(request, reply)) return
    const input = parse(roleSchema, request.body)
    const role = await db.adminRole.create({
      data: { name: input.name, description: input.description ?? null, permissions: input.permissions ?? {} },
    })
    await audit(db, request.adminContext!.user, 'create', 'AdminRole', role.id, undefined, role)
    return reply.code(201).send({ role })
  })

  app.patch('/v1/admin/roles/:id', { preHandler: (request, reply) => requireAdmin(db, request, reply) }, async (request, reply) => {
    if (!requireSuperAdmin(request.adminContext!, reply) || !requireCsrf(request, reply)) return
    const id = (request.params as { id: string }).id
    const input = parse(roleSchema.partial(), request.body)
    const existing = await db.adminRole.findUnique({ where: { id } })
    if (!existing) return reply.code(404).send({ error: 'Role not found' })
    const role = await db.adminRole.update({
      where: { id },
      data: {
        ...(input.name ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.permissions ? { permissions: input.permissions } : {}),
      },
    })
    await audit(db, request.adminContext!.user, 'update', 'AdminRole', role.id, existing, role)
    return reply.send({ role })
  })

  // Collection routes are registered after the fixed routes above.
  app.get('/v1/admin/:collection', { preHandler: (request, reply) => requireAdmin(db, request, reply) }, async (request, reply) => {
    const collection = (request.params as { collection: string }).collection
    if (!isAdminModel(collection) || !request.adminContext) return reply.code(404).send({ error: 'Unknown collection' })
    if (!requirePermission(request.adminContext, collection, 'read', reply)) return

    const query = request.query as { q?: string; published?: string; limit?: string; offset?: string }
    const model = getModel(collection)!
    const where: Record<string, unknown> = {}
    if (query.published !== undefined && scalarFields(collection).some((field) => field.name === 'published')) {
      where.published = query.published === 'true'
    }
    if (query.q?.trim()) {
      const stringFields = scalarFields(collection).filter((field) => field.type === 'String' && !field.isList)
      where.OR = stringFields.map((field) => ({
        [field.name]: { contains: query.q!.trim(), mode: 'insensitive' },
      }))
    }

    const orderBy: Record<string, 'asc' | 'desc'>[] = []
    if (scalarFields(collection).some((field) => field.name === 'sortOrder')) orderBy.push({ sortOrder: 'asc' })
    if (scalarFields(collection).some((field) => field.name === 'createdAt')) orderBy.push({ createdAt: 'desc' })
    if (orderBy.length === 0) orderBy.push({ [modelId(collection)]: 'asc' })

    const limit = Math.min(200, Math.max(1, Number(query.limit ?? 50) || 50))
    const offset = Math.max(0, Number(query.offset ?? 0) || 0)
    const delegate = modelDelegate(db, collection)
    const [items, total] = await Promise.all([
      delegate.findMany({ where, orderBy, take: limit, skip: offset }),
      delegate.count({ where }),
    ])
    return reply.send({ items, total, collection, listFields: modelListFields(collection) })
  })

  app.get('/v1/admin/:collection/:id', { preHandler: (request, reply) => requireAdmin(db, request, reply) }, async (request, reply) => {
    const { collection, id } = request.params as { collection: string; id: string }
    if (!isAdminModel(collection) || !request.adminContext) return reply.code(404).send({ error: 'Unknown collection' })
    if (!requirePermission(request.adminContext, collection, 'read', reply)) return
    const item = await modelDelegate(db, collection).findUnique({ where: idWhere(collection, id) })
    if (!item) return reply.code(404).send({ error: 'Record not found' })
    if (collection === 'Unit') {
      return reply.send({ item: { ...(item as Record<string, unknown>), rooms: await readUnitRooms(db, id) } })
    }
    return reply.send({ item })
  })

  app.post('/v1/admin/:collection', { preHandler: (request, reply) => requireAdmin(db, request, reply) }, async (request, reply) => {
    const collection = (request.params as { collection: string }).collection
    if (!isAdminModel(collection) || !request.adminContext) return reply.code(404).send({ error: 'Unknown collection' })
    if (isReadOnlyModel(collection)) return reply.code(403).send({ error: `${collection} is read-only` })
    if (!requirePermission(request.adminContext, collection, 'write', reply) || !requireCsrf(request, reply)) return

    try {
      const data = coerceRecord(collection, request.body, true)
      const item = await modelDelegate(db, collection).create({ data })
      if (collection === 'Unit') {
        const unitId = String((item as Record<string, unknown>)[modelId(collection)])
        await syncUnitRooms(db, unitId, (request.body as { rooms?: unknown }).rooms)
      }
      await audit(db, request.adminContext.user, 'create', collection, String((item as Record<string, unknown>)[modelId(collection)]), undefined, item)
      return reply.code(201).send({ item })
    } catch (error) {
      return reply.code(400).send({ error: error instanceof Error ? error.message : 'Invalid record' })
    }
  })

  app.patch('/v1/admin/:collection/:id', { preHandler: (request, reply) => requireAdmin(db, request, reply) }, async (request, reply) => {
    const { collection, id } = request.params as { collection: string; id: string }
    if (!isAdminModel(collection) || !request.adminContext) return reply.code(404).send({ error: 'Unknown collection' })
    if (isReadOnlyModel(collection)) return reply.code(403).send({ error: `${collection} is read-only` })
    if (!requirePermission(request.adminContext, collection, 'write', reply) || !requireCsrf(request, reply)) return

    const delegate = modelDelegate(db, collection)
    const before = await delegate.findUnique({ where: idWhere(collection, id) })
    if (!before) return reply.code(404).send({ error: 'Record not found' })

    try {
      const data = coerceRecord(collection, request.body, false)
      const item = await delegate.update({ where: idWhere(collection, id), data })

      if (collection === 'Unit') {
        await syncUnitRooms(db, id, (request.body as { rooms?: unknown }).rooms)
        const previous = before as { status?: string; price?: number | null }
        const next = item as { status?: string; price?: number | null }
        if (previous.status !== next.status || previous.price !== next.price) {
          await db.unitStatusHistory.create({
            data: {
              unitId: id,
              previousStatus: previous.status ?? null,
              status: next.status ?? 'available',
              price: next.price ?? null,
              actor: request.adminContext.user.email,
              note: 'Updated from admin CMS',
            },
          })
        }
      }

      await audit(db, request.adminContext.user, 'update', collection, id, before, item)
      return reply.send({ item })
    } catch (error) {
      return reply.code(400).send({ error: error instanceof Error ? error.message : 'Invalid record' })
    }
  })

  app.delete('/v1/admin/:collection/:id', { preHandler: (request, reply) => requireAdmin(db, request, reply) }, async (request, reply) => {
    const { collection, id } = request.params as { collection: string; id: string }
    if (!isAdminModel(collection) || !request.adminContext) return reply.code(404).send({ error: 'Unknown collection' })
    if (isReadOnlyModel(collection)) return reply.code(403).send({ error: `${collection} is read-only` })
    if (!requirePermission(request.adminContext, collection, 'delete', reply) || !requireCsrf(request, reply)) return

    const delegate = modelDelegate(db, collection)
    const before = await delegate.findUnique({ where: idWhere(collection, id) })
    if (!before) return reply.code(404).send({ error: 'Record not found' })
    try {
      await delegate.delete({ where: idWhere(collection, id) })
      await audit(db, request.adminContext.user, 'delete', collection, id, before)
      return reply.send({ ok: true })
    } catch (error) {
      return reply.code(400).send({ error: error instanceof Error ? error.message : 'Could not delete record' })
    }
  })

  app.post('/v1/admin/:collection/:id/publish', { preHandler: (request, reply) => requireAdmin(db, request, reply) }, async (request, reply) => {
    const { collection, id } = request.params as { collection: string; id: string }
    if (!isAdminModel(collection) || !request.adminContext) return reply.code(404).send({ error: 'Unknown collection' })
    if (!requirePermission(request.adminContext, collection, 'write', reply) || !requireCsrf(request, reply)) return
    if (!scalarFields(collection).some((field) => field.name === 'published')) {
      return reply.code(400).send({ error: 'Collection has no publish state' })
    }
    const item = await modelDelegate(db, collection).update({
      where: idWhere(collection, id),
      data: { published: true },
    })
    await audit(db, request.adminContext.user, 'publish', collection, id, undefined, item)
    return reply.send({ item })
  })

  app.post('/v1/admin/:collection/:id/unpublish', { preHandler: (request, reply) => requireAdmin(db, request, reply) }, async (request, reply) => {
    const { collection, id } = request.params as { collection: string; id: string }
    if (!isAdminModel(collection) || !request.adminContext) return reply.code(404).send({ error: 'Unknown collection' })
    if (!requirePermission(request.adminContext, collection, 'write', reply) || !requireCsrf(request, reply)) return
    if (!scalarFields(collection).some((field) => field.name === 'published')) {
      return reply.code(400).send({ error: 'Collection has no publish state' })
    }
    const item = await modelDelegate(db, collection).update({
      where: idWhere(collection, id),
      data: { published: false },
    })
    await audit(db, request.adminContext.user, 'unpublish', collection, id, undefined, item)
    return reply.send({ item })
  })
}

export { ADMIN_MODELS }
