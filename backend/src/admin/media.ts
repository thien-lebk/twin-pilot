import { randomUUID } from 'node:crypto'
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type { PrismaClient } from '@prisma/client'
import { requireAdmin, requireCsrf, requirePermission } from './auth.js'

const MAX_BYTES = 6 * 1024 * 1024
const BODY_LIMIT = 12 * 1024 * 1024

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
      if (buffer.length > MAX_BYTES) {
        return reply.code(413).send({ error: `Files must be ${Math.round(MAX_BYTES / (1024 * 1024))} MB or smaller` })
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
