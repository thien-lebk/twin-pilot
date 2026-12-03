import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import { hashPassword } from '../src/admin/auth.js'
import { ADMIN_MODELS, isReadOnlyModel } from '../src/admin/catalog.js'

const db = new PrismaClient()

// Read-only collections never get write/delete, not even for an editor role.
const readWrite = Object.fromEntries(
  ADMIN_MODELS.filter((model) => !isReadOnlyModel(model)).map((model) => [model, ['read', 'write']]),
)
const readOnly = Object.fromEntries(ADMIN_MODELS.map((model) => [model, ['read']]))

const roleDefinitions = [
  {
    name: 'Administrator',
    description: 'Full CMS administration.',
    permissions: { '*': ['read', 'write', 'delete'] },
  },
  {
    name: 'Content Editor',
    description: 'Creates and updates project, tower, unit and tour content.',
    permissions: {
      ...readWrite,
      Enquiry: ['read'],
    },
  },
  {
    name: 'Sales & Inventory',
    description: 'Updates inventory and works sales enquiries.',
    permissions: {
      ...readOnly,
      Unit: ['read', 'write'],
      UnitStatusHistory: ['read'],
      Enquiry: ['read', 'write'],
    },
  },
  {
    name: 'Viewer',
    description: 'Read-only access to content.',
    permissions: readOnly,
  },
]

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const password = process.env.ADMIN_PASSWORD
  const name = process.env.ADMIN_NAME?.trim() || 'CMS Administrator'

  if (!email || !password) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD before running seed-admin.')
  }

  const roles = new Map<string, string>()
  for (const definition of roleDefinitions) {
    const role = await db.adminRole.upsert({
      where: { name: definition.name },
      update: {
        description: definition.description,
        permissions: definition.permissions,
      },
      create: {
        name: definition.name,
        description: definition.description,
        permissions: definition.permissions,
      },
    })
    roles.set(role.name, role.id)
  }

  const adminRoleId = roles.get('Administrator')
  if (!adminRoleId) throw new Error('Administrator role was not created.')

  const user = await db.adminUser.upsert({
    where: { email },
    update: {
      name,
      passwordHash: await hashPassword(password),
      roleId: adminRoleId,
      active: true,
    },
    create: {
      email,
      name,
      passwordHash: await hashPassword(password),
      roleId: adminRoleId,
      active: true,
    },
  })

  console.log(`Admin ready: ${user.email}`)
  console.log(`Roles ready: ${[...roles.keys()].join(', ')}`)
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => {
    await db.$disconnect()
  })
