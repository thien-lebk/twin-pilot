import 'dotenv/config'
import Fastify from 'fastify'
import { buildApp } from './app-factory.js'

// Vercel's Fastify integration detects this entrypoint by the direct
// Fastify import, the Fastify instance and the listen() call.
const fastify = Fastify({
  logger: { level: process.env.LOG_LEVEL ?? 'info', transport: undefined },
})

await buildApp({ instance: fastify })

await fastify.listen({
  port: Number(process.env.PORT ?? 3000),
  host: '0.0.0.0',
})
