import 'dotenv/config'
import { buildApp } from './app-factory.js'

const port = Number(process.env.PORT ?? 8787)
const host = process.env.HOST ?? '127.0.0.1'

const app = await buildApp()

try {
  await app.listen({ port, host })
  app.log.info(`Twin 360 API listening on http://${host}:${port}`)
} catch (error) {
  app.log.error(error)
  process.exit(1)
}

const shutdown = async (signal: string) => {
  app.log.info(`Received ${signal}; shutting down`)
  await app.close()
  process.exit(0)
}

process.on('SIGINT', () => void shutdown('SIGINT'))
process.on('SIGTERM', () => void shutdown('SIGTERM'))
