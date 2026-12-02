import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as { twin360Prisma?: PrismaClient }

export const prisma =
  globalForPrisma.twin360Prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  })

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.twin360Prisma = prisma
}
