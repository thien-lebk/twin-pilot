import 'dotenv/config'
import Fastify from 'fastify'
import { buildApp } from './app-factory.js'

// Vercel's Fastify integration detects this entrypoint by the direct
// Fastify import, the Fastify instance and the listen() call.
const fastify = Fastify({
  logger: { level: process.env.LOG_LEVEL ?? 'info', transport: undefined },
})

await buildApp({ instance: fastify })

// Vercel stubs http.Server.listen() while importing the entrypoint and
// captures the server instance. Do not await this call: the stub never emits
// the listening event, so awaiting would block module initialization.
fastify
  .listen({
    port: Number(process.env.PORT ?? 3000),
    host: '0.0.0.0',
  })
  .catch((error: unknown) => {
    fastify.log.error(error)
    process.exitCode = 1
  })
