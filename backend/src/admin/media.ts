import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type { PrismaClient } from '@prisma/client'
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client'
import { get as getBlob } from '@vercel/blob'
import { requireAdmin, requireCsrf, requirePermission } from './auth.js'

// Inline uploads (base64 in the request body) only suit the local database
// store: Vercel Functions cap request bodies at 4.5 MB, base64 adds ~33%.
const MAX_INLINE_BYTES = 6 * 1024 * 1024
const BODY_LIMIT = 12 * 1024 * 1024
// Client uploads bypass the function entirely, so only the store limits us.
const MAX_BLOB_BYTES = 200 * 1024 * 1024
// A store is created as either public or private and uploads must match it.
// Private stores serve nothing anonymously, so those files are proxied below.
const BLOB_ACCESS: 'public' | 'private' =
  process.env.BLOB_ACCESS?.trim().toLowerCase() === 'private' ? 'private' : 'public'
const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/avif', 'image/gif', 'image/svg+xml']
const ALLOWED_MEDIA_TYPES = [...ALLOWED_IMAGE_TYPES, 'video/mp4', 'video/webm']

function blobToken(): string | undefined {
  const token = process.env.BLOB_READ_WRITE_TOKEN?.trim()
  return token ? token : undefined
}

// The Blob client SDK posts the upload token request without cookies, so the
// admin exchanges its cookie session for a short-lived bearer token first.
const UPLOAD_TOKEN_TTL_MS = 10 * 60 * 1000

function signUploadToken(secret: string, sessionId: string, expiresAt: number): string {
  return createHmac('sha256', secret).update(`${sessionId}.${expiresAt}`).digest('base64url')
}

function issueUploadToken(secret: string, sessionId: string): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + UPLOAD_TOKEN_TTL_MS
  return { token: `${sessionId}.${expiresAt}.${signUploadToken(secret, sessionId, expiresAt)}`, expiresAt }
}

function parseUploadToken(secret: string, token: string): { sessionId: string } | null {
  const [sessionId, expires, signature] = token.split('.')
  if (!sessionId || !expires || !signature) return null
  const expiresAt = Number(expires)
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) return null
  const expected = signUploadToken(secret, sessionId, expiresAt)
  if (expected.length !== signature.length) return null
  if (!timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) return null
  return { sessionId }
}

const ALLOWED_MIME = /^(image\/(png|jpe?g|webp|avif|gif|svg\+xml)|video\/(mp4|webm))$/

type UploadBody = {
  filename?: string
  dataUrl?: string
  alt?: string
  width?: number
  height?: number
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'asset'
}

export function mediaObjectUrl(key: string): string {
  return `/v1/media/${key}`
}

export async function registerMediaRoutes(app: FastifyInstance, db: PrismaClient) {
  app.get('/v1/admin/media/config', { preHandler: (request, reply) => requireAdmin(db, request, reply) }, async (_request, reply) => {
    const storage = blobToken() ? 'blob' : 'database'
    return reply.send({
      storage,
      access: storage === 'blob' ? BLOB_ACCESS : null,
      maxBytes: storage === 'blob' ? MAX_BLOB_BYTES : MAX_INLINE_BYTES,
      allowedTypes: ALLOWED_MEDIA_TYPES,
    })
  })

  // Exchanges the cookie session for the bearer token the Blob SDK sends.
  app.post(
    '/v1/admin/media/upload-session',
    { preHandler: (request, reply) => requireAdmin(db, request, reply) },
    async (request, reply) => {
      if (!request.adminContext) return
      if (!requirePermission(request.adminContext, 'MediaAsset', 'write', reply) || !requireCsrf(request, reply)) return
      const token = blobToken()
      if (!token) return reply.code(501).send({ error: 'Blob storage is not configured' })

      const { token: uploadToken, expiresAt } = issueUploadToken(token, request.adminContext.session.id)
      return reply.send({ token: uploadToken, expiresAt })
    },
  )

  // Vercel Blob client uploads: the browser sends the file straight to the
  // store and this route only issues the client token.
  app.post('/v1/admin/media/client-upload', async (request, reply) => {
    const header = request.headers.authorization
    const bearer = typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7) : ''
    if (!bearer) return reply.code(401).send({ error: 'Upload token is missing or expired' })

    const token = blobToken()
    if (!token) return reply.code(501).send({ error: 'Blob storage is not configured' })

    const parsed = parseUploadToken(token, bearer)
    if (!parsed) return reply.code(401).send({ error: 'Upload token is missing or expired' })

    const session = await db.adminSession.findUnique({
      where: { id: parsed.sessionId },
      include: { user: { include: { role: true } } },
    })
    if (!session || session.expiresAt < new Date() || !session.user.active) {
      return reply.code(401).send({ error: 'Upload token is missing or expired' })
    }
    const role = session.user.role
    const allowed = role.name === 'Administrator' ? ['*'] : (role.permissions as Record<string, string[]>).MediaAsset ?? []
    if (!allowed.includes('*') && !allowed.includes('write')) {
      return reply.code(403).send({ error: 'You do not have write access to MediaAsset' })
    }

    try {
      const result = await handleUpload({
        token,
        request: request.raw,
        body: request.body as HandleUploadBody,
        onBeforeGenerateToken: async () => ({
          allowedContentTypes: ALLOWED_MEDIA_TYPES,
          maximumSizeInBytes: MAX_BLOB_BYTES,
          addRandomSuffix: true,
          cacheControlMaxAge: 60 * 60 * 24 * 365,
        }),
      })
      return reply.send(result)
    } catch (error) {
      return reply.code(400).send({ error: error instanceof Error ? error.message : 'Upload could not be authorised' })
    }
  })

  // Called by the admin after a blob upload so the asset shows up in the library.
  app.post(
    '/v1/admin/media/register',
    { preHandler: (request, reply) => requireAdmin(db, request, reply) },
    async (request, reply) => {
      if (!request.adminContext) return
      if (!requirePermission(request.adminContext, 'MediaAsset', 'write', reply) || !requireCsrf(request, reply)) return

      const body = (request.body ?? {}) as {
        url?: string
        pathname?: string
        contentType?: string
        alt?: string
        width?: number
        height?: number
        duration?: number
      }
      const uploadedUrl = typeof body.url === 'string' ? body.url.trim() : ''
      if (!/^https:\/\//.test(uploadedUrl)) return reply.code(400).send({ error: 'Expected an https URL from the upload' })

      const key = (typeof body.pathname === 'string' && body.pathname.trim()) || uploadedUrl.split('/').pop() || randomUUID()
      if (/[\\?#]/.test(key) || key.split('/').includes('..')) {
        return reply.code(400).send({ error: 'Invalid pathname' })
      }
      // A private store rejects anonymous reads, so content stores a path this
      // API can serve instead of the unreachable *.private.blob... URL.
      const url = BLOB_ACCESS === 'private' ? `/v1/media/blob/${key}` : uploadedUrl
      const storage = BLOB_ACCESS === 'private' ? 'blob-private' : 'blob'
      const mimeType = typeof body.contentType === 'string' && body.contentType ? body.contentType : 'application/octet-stream'
      if (!ALLOWED_MEDIA_TYPES.includes(mimeType)) return reply.code(400).send({ error: 'Unsupported media type' })

      const asset = await db.mediaAsset.upsert({
        where: { key },
        create: {
          key,
          url,
          mimeType,
          alt: typeof body.alt === 'string' && body.alt.trim() ? body.alt.trim() : null,
          width: typeof body.width === 'number' ? body.width : null,
          height: typeof body.height === 'number' ? body.height : null,
          duration: typeof body.duration === 'number' ? body.duration : null,
        },
        update: { url, mimeType },
      })

      try {
        await db.adminAuditLog.create({
          data: {
            actorId: request.adminContext.user.id,
            action: 'upload',
            entity: 'MediaAsset',
            entityId: asset.id,
            after: { key, mimeType, storage },
          },
        })
      } catch {
        // Auditing must not fail the upload.
      }

      return reply.code(201).send({ asset })
    },
  )

  // Streams a private-store blob. Pathnames carry a random suffix, and the
  // store rejects anonymous reads, so this is the only way the public site can
  // show an uploaded file.
  app.get('/v1/media/blob/*', async (request: FastifyRequest, reply: FastifyReply) => {
    const token = blobToken()
    if (!token) return reply.code(404).send({ error: 'Media not found' })
    const pathname = (request.params as { '*': string })['*']
    if (!pathname || pathname.split('/').includes('..')) return reply.code(400).send({ error: 'Invalid pathname' })

    const result = await getBlob(pathname, { access: BLOB_ACCESS, token }).catch(() => null)
    if (!result || result.statusCode !== 200) return reply.code(404).send({ error: 'Media not found' })

    return reply
      .header('Content-Type', result.blob.contentType)
      .header('Cache-Control', 'public, max-age=31536000, immutable')
      .header('Content-Length', String(result.blob.size))
      .send(Buffer.from(await new Response(result.stream).arrayBuffer()))
  })

  app.get('/v1/media/:key', async (request: FastifyRequest, reply: FastifyReply) => {
    const { key } = request.params as { key: string }
    const blob = await db.mediaBlob.findUnique({ where: { key } })
    if (!blob) return reply.code(404).send({ error: 'Media not found' })
    return reply
      .header('Content-Type', blob.mimeType)
      .header('Cache-Control', 'public, max-age=31536000, immutable')
      .header('Content-Length', String(blob.size))
      .send(Buffer.from(blob.data))
  })

  app.post(
    '/v1/admin/media/upload',
    { bodyLimit: BODY_LIMIT, preHandler: (request, reply) => requireAdmin(db, request, reply) },
    async (request, reply) => {
      if (!request.adminContext) return
      if (!requirePermission(request.adminContext, 'MediaAsset', 'write', reply) || !requireCsrf(request, reply)) return

      const body = (request.body ?? {}) as UploadBody
      const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl : ''
      const match = /^data:([^;,]+);base64,(.+)$/s.exec(dataUrl)
      if (!match) return reply.code(400).send({ error: 'Expected a base64 data URL' })

      const mimeType = match[1].toLowerCase()
      if (!ALLOWED_MIME.test(mimeType)) {
        return reply.code(400).send({ error: 'Only PNG, JPEG, WebP, AVIF, GIF, SVG, MP4 and WebM files are allowed' })
      }

      const buffer = Buffer.from(match[2], 'base64')
      if (buffer.length === 0) return reply.code(400).send({ error: 'The uploaded file is empty' })
      if (buffer.length > MAX_INLINE_BYTES) {
        return reply.code(413).send({ error: `Files must be ${Math.round(MAX_INLINE_BYTES / (1024 * 1024))} MB or smaller` })
      }

      const filename = typeof body.filename === 'string' && body.filename.trim() ? body.filename.trim() : 'upload'
      const extension = filename.includes('.') ? filename.split('.').pop()!.toLowerCase() : ''
      const key = `${slugify(filename)}-${randomUUID().slice(0, 8)}${extension ? `.${extension}` : ''}`

      const asset = await db.mediaAsset.create({
        data: {
          key,
          url: mediaObjectUrl(key),
          mimeType,
          width: typeof body.width === 'number' ? body.width : null,
          height: typeof body.height === 'number' ? body.height : null,
          alt: typeof body.alt === 'string' && body.alt.trim() ? body.alt.trim() : null,
        },
      })

      await db.mediaBlob.create({
        data: { key, data: buffer, mimeType, size: buffer.length },
      })

      try {
        await db.adminAuditLog.create({
          data: {
            actorId: request.adminContext.user.id,
            action: 'upload',
            entity: 'MediaAsset',
            entityId: asset.id,
            after: { key, mimeType, size: buffer.length },
          },
        })
      } catch {
        // Auditing must not fail the upload.
      }

      return reply.code(201).send({ asset })
    },
  )
}
