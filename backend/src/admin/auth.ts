import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import type { FastifyReply, FastifyRequest } from 'fastify'
import type { PrismaClient } from '@prisma/client'

const scrypt = promisify(scryptCallback)
const SESSION_COOKIE = 'twin_admin_session'
const SESSION_HOURS = 12

// The admin app and this API are deployed as two Vercel projects, so the session cookie is
// cross-site in production. Set ADMIN_COOKIE_SAMESITE=lax when both sit on the same site.
const configuredSameSite = process.env.ADMIN_COOKIE_SAMESITE?.trim().toLowerCase()
const SESSION_COOKIE_SAME_SITE: 'lax' | 'strict' | 'none' =
  configuredSameSite === 'lax' || configuredSameSite === 'strict' || configuredSameSite === 'none'
    ? configuredSameSite
    : process.env.NODE_ENV === 'production'
      ? 'none'
      : 'lax'
const SESSION_COOKIE_SECURE = process.env.NODE_ENV === 'production'

export type AdminUserContext = {
  id: string
  email: string
  name: string
  role: {
    id: string
    name: string
    permissions: Record<string, string[]>
  }
}

export type AdminContext = {
  user: AdminUserContext
  session: {
    id: string
    csrfToken: string
  }
}

declare module 'fastify' {
  interface FastifyRequest {
    adminContext?: AdminContext
  }
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex')
  const derived = (await scrypt(password, salt, 64)) as Buffer
  return `scrypt$${salt}$${derived.toString('hex')}`
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, salt, hash] = stored.split('$')
  if (scheme !== 'scrypt' || !salt || !hash) return false
  const derived = (await scrypt(password, salt, 64)) as Buffer
  const expected = Buffer.from(hash, 'hex')
  return derived.length === expected.length && timingSafeEqual(derived, expected)
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

function publicUser(user: {
  id: string
  email: string
  name: string
  role: { id: string; name: string; permissions: unknown }
}): AdminUserContext {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: {
      id: user.role.id,
      name: user.role.name,
      permissions:
        user.role.permissions && typeof user.role.permissions === 'object'
          ? (user.role.permissions as Record<string, string[]>)
          : {},
    },
  }
}

export async function createSession(
  db: PrismaClient,
  user: { id: string; email: string; name: string; role: { id: string; name: string; permissions: unknown } },
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<{ user: AdminUserContext; csrfToken: string }> {
  const token = randomBytes(32).toString('hex')
  const csrfToken = randomBytes(24).toString('hex')
  const expiresAt = new Date(Date.now() + SESSION_HOURS * 60 * 60 * 1000)

  await db.adminSession.create({
    data: {
      tokenHash: hashToken(token),
      csrfToken,
      userId: user.id,
      expiresAt,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent']?.slice(0, 500) ?? null,
    },
  })

  reply.setCookie(SESSION_COOKIE, token, {
    path: '/',
    httpOnly: true,
    secure: SESSION_COOKIE_SECURE,
    sameSite: SESSION_COOKIE_SAME_SITE,
    maxAge: SESSION_HOURS * 60 * 60,
  })

  return { user: publicUser(user), csrfToken }
}

export async function clearSession(db: PrismaClient, request: FastifyRequest): Promise<void> {
  const token = request.cookies[SESSION_COOKIE]
  if (token) {
    await db.adminSession.deleteMany({ where: { tokenHash: hashToken(token) } })
  }
}

export function clearSessionCookie(reply: FastifyReply): void {
  reply.clearCookie(SESSION_COOKIE, {
    path: '/',
    httpOnly: true,
    secure: SESSION_COOKIE_SECURE,
    sameSite: SESSION_COOKIE_SAME_SITE,
  })
}

export async function loadAdminContext(db: PrismaClient, request: FastifyRequest): Promise<AdminContext | null> {
  const token = request.cookies[SESSION_COOKIE]
  if (!token) return null

  const session = await db.adminSession.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { include: { role: true } } },
  })

  if (!session || session.expiresAt < new Date() || !session.user.active) {
    if (session) await db.adminSession.delete({ where: { id: session.id } }).catch(() => undefined)
    return null
  }

  return {
    user: publicUser(session.user),
    session: { id: session.id, csrfToken: session.csrfToken },
  }
}

export async function requireAdmin(db: PrismaClient, request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const context = await loadAdminContext(db, request)
  if (!context) {
    reply.code(401).send({ error: 'Authentication required' })
    return
  }
  request.adminContext = context
}

export function requireCsrf(request: FastifyRequest, reply: FastifyReply): boolean {
  const context = request.adminContext
  const header = request.headers['x-csrf-token']
  if (!context || typeof header !== 'string' || header !== context.session.csrfToken) {
    reply.code(403).send({ error: 'Invalid CSRF token' })
    return false
  }
  return true
}

export function can(
  context: AdminContext,
  collection: string,
  action: 'read' | 'write' | 'delete',
): boolean {
  if (context.user.role.name === 'Administrator') return true
  const permissions = context.user.role.permissions
  const allowed = permissions[collection] ?? permissions['*'] ?? []
  return Array.isArray(allowed) && (allowed.includes(action) || allowed.includes('*'))
}

export function requirePermission(
  context: AdminContext,
  collection: string,
  action: 'read' | 'write' | 'delete',
  reply: FastifyReply,
): boolean {
  if (can(context, collection, action)) return true
  reply.code(403).send({ error: `You do not have ${action} access to ${collection}` })
  return false
}

export { publicUser }
